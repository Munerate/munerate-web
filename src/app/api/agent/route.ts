import { systemPrompt } from "@/lib/agent/prompt";
import { MAX_QUESTION_CHARS } from "@/lib/agent/starters";
import { recordCall } from "@/lib/agent/totals";
import { agentModel, readFeed, upstream } from "@/lib/agent/upstream";
import { clientIp, ipKey, rateLimit } from "@/lib/security";

/**
 * POST /api/agent — one visitor question, answered by an open model on a
 * machine on the PodTorrent network, streamed back as server-sent events.
 *
 * Events (each `data: <json>`):
 *   route  { nodeId, flightId, requestId, model, tokensInAbout }  which machine has it (opaque id), once known
 *   first  { ms }                                                  time to the first token
 *   delta  { text }                                                one streamed chunk (about one token)
 *   end    { status, tokensIn, tokensOut, durationMs, usd }        the engine's counts; usd is the gateway's cost at the machine's price, or null
 *   error  { code, message, status }
 *
 * Nothing of the question or the answer is logged or stored here. There is
 * no fallback to any other provider: if no machine can take the request,
 * the visitor is told so.
 */
export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 60;

const MAX_TOKENS = 320;
const MAX_HISTORY = 6; // earlier turns kept, besides the new question
const MAX_TURN_CHARS = 1200;
const PER_IP_PER_HOUR = 12;
const DEFAULT_DAILY = 300;

interface Turn {
  role: "user" | "assistant";
  content: string;
}

type ErrorCode = "not_configured" | "bad_request" | "limit" | "busy" | "capacity" | "upstream";

const MESSAGES: Record<ErrorCode, string> = {
  not_configured: "The agent is not connected in this build.",
  bad_request: "That question could not be read. Please try a shorter one.",
  limit: "You have reached the limit for questions from this network for now. Please try again later.",
  busy: "The agent has answered as many questions as it may today. Please come back tomorrow.",
  capacity: "No machine on the network is free to take this right now. Please try again in a moment.",
  upstream: "The machine did not answer. Please try again in a moment.",
};

const fail = (code: ErrorCode, status: number) => Response.json({ error: { code, message: MESSAGES[code] } }, { status });

// A second, in-process layer under the stored limits: it holds even if the database is unreachable.
const local = new Map<string, { start: number; n: number }>();
function localLimit(key: string, max: number, windowMs: number): boolean {
  const now = Date.now();
  const hit = local.get(key);
  if (!hit || now - hit.start > windowMs) {
    if (local.size > 5000) local.clear();
    local.set(key, { start: now, n: 1 });
    return true;
  }
  hit.n++;
  return hit.n <= max;
}

/** Requests on this instance still waiting to learn their machine. An early match is only trusted when there is one. */
let awaitingRoute = 0;

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function parse(body: unknown): Turn[] | null {
  const list = (body as { messages?: unknown } | null)?.messages;
  if (!Array.isArray(list) || !list.length) return null;
  const turns: Turn[] = [];
  for (const m of list.slice(-(MAX_HISTORY + 1))) {
    const role = (m as Turn | null)?.role;
    const content = (m as Turn | null)?.content;
    if ((role !== "user" && role !== "assistant") || typeof content !== "string") return null;
    const text = content.replace(/[\u0000-\u0008\u000b-\u001f\u007f]+/g, " ").trim();
    if (!text) return null;
    turns.push({ role, content: text.slice(0, MAX_TURN_CHARS) });
  }
  const last = turns[turns.length - 1];
  if (!last || last.role !== "user" || last.content.length > MAX_QUESTION_CHARS) return null;
  return turns;
}

/**
 * Engine-specific request fields from AGENT_EXTRA_BODY (a JSON object), e.g.
 * {"chat_template_kwargs":{"enable_thinking":false}} for a model that would
 * otherwise spend its token budget on hidden reasoning before answering.
 * The fields this route sets itself always win.
 */
function extraBody(): Record<string, unknown> {
  const raw = process.env.AGENT_EXTRA_BODY;
  if (!raw) return {};
  try {
    const v: unknown = JSON.parse(raw);
    return v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

export async function POST(req: Request) {
  const up = upstream();
  const model = agentModel();
  if (!up || !model) return fail("not_configured", 503);

  let turns: Turn[] | null = null;
  try {
    turns = parse(await req.json());
  } catch {
    turns = null;
  }
  if (!turns) return fail("bad_request", 400);

  const ip = ipKey(await clientIp());
  const day = new Date().toISOString().slice(0, 10);
  const daily = Math.max(1, Number(process.env.AGENT_DAILY_LIMIT) || DEFAULT_DAILY);
  if (!localLimit(`ip:${ip}`, PER_IP_PER_HOUR, 3_600_000) || !(await rateLimit("agent", ip, PER_IP_PER_HOUR, 3_600_000))) return fail("limit", 429);
  if (!localLimit(`day:${day}`, daily, 86_400_000) || !(await rateLimit("agent-day", day, daily, 86_400_000))) return fail("busy", 429);

  const messages = [{ role: "system", content: systemPrompt() }, ...turns];
  const abort = new AbortController();
  req.signal.addEventListener("abort", () => abort.abort());
  const enc = new TextEncoder();

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      let closed = false;
      const send = (event: Record<string, unknown>) => {
        if (closed) return;
        try {
          controller.enqueue(enc.encode(`data: ${JSON.stringify(event)}\n\n`));
        } catch {
          closed = true;
        }
      };
      const close = () => {
        if (closed) return;
        closed = true;
        try {
          controller.close();
        } catch {
          /* already closed by the client */
        }
      };

      const sentAt = Date.now();
      const tokensInAbout = Math.max(1, Math.round(JSON.stringify(messages).length / 4));
      let routed: string | null = null; // the flight id the browser was told about
      let headersIn = false;
      awaitingRoute++;
      let waiting = true;
      const settled = () => {
        if (waiting) {
          waiting = false;
          awaitingRoute = Math.max(0, awaitingRoute - 1);
        }
      };

      try {
        // What was already in flight for this website before this request: anything new after it may be ours.
        const before = new Set(((await readFeed(1000))?.flights ?? []).map((f) => f.id));

        const call = fetch(`${up.url}/v1/chat/completions`, {
          method: "POST",
          headers: { Authorization: `Bearer ${up.key}`, "Content-Type": "application/json" },
          body: JSON.stringify({ ...extraBody(), model, messages, stream: true, max_tokens: MAX_TOKENS, temperature: 0.2 }),
          signal: abort.signal,
          cache: "no-store",
        });
        call.catch(() => undefined);

        // While the machine works, look for our flight so the browser can draw the prompt going out to the right
        // machine. Trusted only when it is unambiguous; confirmed by request id once the response starts.
        void (async () => {
          for (let i = 0; i < 12 && !headersIn && !closed; i++) {
            await sleep(350);
            if (headersIn || closed) return;
            const feed = await readFeed(300);
            if (!feed || headersIn || closed) return;
            const fresh = feed.flights.filter((f) => !before.has(f.id) && !f.done && f.t0 >= sentAt - 2000);
            if (fresh.length === 1 && awaitingRoute === 1 && !routed) {
              const f = fresh[0]!;
              routed = f.id;
              send({ type: "route", nodeId: f.nodeId, flightId: f.id, requestId: f.requestId, model, tokensInAbout });
              return;
            }
          }
        })();

        let res: Response;
        try {
          res = await call;
        } catch {
          headersIn = true;
          settled();
          send({ type: "error", code: "upstream", message: MESSAGES.upstream, status: 502 });
          return close();
        }
        headersIn = true;
        settled();

        if (!res.ok || !res.body) {
          // Our own wording, not the upstream's: its messages can name models, keys or machines.
          const code: ErrorCode = res.status === 503 ? "capacity" : res.status === 429 ? "busy" : res.status === 401 || res.status === 403 ? "not_configured" : "upstream";
          console.error(`[agent] upstream ${res.status}`);
          send({ type: "error", code, message: MESSAGES[code], status: res.status });
          return close();
        }

        // The response has started: the request id says for certain which flight, and so which machine, is ours.
        const requestId = res.headers.get("x-podtorrent-request-id");
        const confirm = async (tries: number) => {
          for (let i = 0; i < tries && !closed; i++) {
            const f = requestId ? (await readFeed(300))?.flights.find((x) => x.requestId === requestId) : undefined;
            if (f) return f;
            if (i < tries - 1) await sleep(350);
          }
          return undefined;
        };
        const mine = await confirm(2);
        if (mine ? mine.id !== routed : !routed) {
          routed = mine?.id ?? "";
          send({ type: "route", nodeId: mine?.nodeId ?? null, flightId: mine?.id ?? null, requestId, model, tokensInAbout });
        } else if (requestId) send({ type: "route", nodeId: mine?.nodeId ?? null, flightId: routed, requestId, model, tokensInAbout });

        // Relay the stream: text as it comes, and the engine's own counts from the closing usage chunk.
        const reader = res.body.getReader();
        const dec = new TextDecoder();
        let buf = "";
        let first = false;
        let chunks = 0;
        let tokensIn: number | null = null;
        let tokensOut: number | null = null;
        const onData = (data: string) => {
          if (data === "[DONE]") return;
          let j: { choices?: { delta?: { content?: unknown } }[]; usage?: { prompt_tokens?: unknown; completion_tokens?: unknown } | null };
          try {
            j = JSON.parse(data);
          } catch {
            return;
          }
          const text = j.choices?.[0]?.delta?.content;
          if (typeof text === "string" && text) {
            if (!first) {
              first = true;
              send({ type: "first", ms: Date.now() - sentAt });
            }
            chunks++;
            send({ type: "delta", text });
          }
          if (j.usage) {
            if (typeof j.usage.prompt_tokens === "number") tokensIn = j.usage.prompt_tokens;
            if (typeof j.usage.completion_tokens === "number") tokensOut = j.usage.completion_tokens;
          }
        };
        try {
          for (;;) {
            const { done, value } = await reader.read();
            if (done) break;
            buf += dec.decode(value, { stream: true });
            let nl: number;
            while ((nl = buf.indexOf("\n")) >= 0) {
              const line = buf.slice(0, nl).trim();
              buf = buf.slice(nl + 1);
              if (line.startsWith("data:")) onData(line.slice(5).trim());
            }
          }
        } catch {
          send({ type: "error", code: "upstream", message: MESSAGES.upstream, status: 502 });
          return close();
        }
        const durationMs = Date.now() - sentAt;

        // The cost is the gateway's figure (tokens at the machine's price), read from the finished flight. If the
        // feed cannot say, it is reported as unknown: never estimated here.
        let usd: number | null = null;
        if (requestId) {
          for (let i = 0; i < 4 && !closed; i++) {
            const f = (await readFeed(300))?.flights.find((x) => x.requestId === requestId);
            if (f?.done) {
              usd = f.done.usd;
              tokensIn ??= f.done.tokensIn;
              tokensOut ??= f.done.tokensOut;
              break;
            }
            if (!f && i >= 1) break;
            await sleep(400);
          }
        }
        send({ type: "end", status: 200, tokensIn, tokensOut: tokensOut ?? chunks, durationMs, usd });
        await recordCall({ tokensOut: tokensOut ?? chunks, usd });
        close();
      } finally {
        settled();
        close();
      }
    },
    cancel() {
      abort.abort();
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-store, no-transform",
      "X-Accel-Buffering": "no",
    },
  });
}
