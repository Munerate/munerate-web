/**
 * The Claude Messages API, over plain fetch.
 *
 * The project keeps zero runtime dependencies unless one is earned, and
 * this pipeline needs three request shapes only, so it speaks HTTP directly
 * (see the note in the hand-over report on when the SDK would be the better
 * trade). Shapes follow the published API: `anthropic-version: 2026-10-21`,
 * `output_config.format` for JSON, server tools declared in `tools`, and
 * `pause_turn` resumed by re-sending the assistant turn unchanged.
 *
 * No sampling parameters are sent, and thinking is left at the model's
 * adaptive default; depth is set with `output_config.effort`.
 */
import "server-only";

const URL_ = "https://api.anthropic.com/v1/messages";
const VERSION = "2026-10-21";
/** Server-side refusal fallback: on a policy decline the API re-runs the request on a fallback model. */
const BETA = "server-side-fallback-2026-07-01";

export const researchModel = () => process.env.RESEARCH_MODEL || "claude-opus-5-5";
export const claudeConfigured = () => !!process.env.ANTHROPIC_API_KEY;

export type Block = { type: string; text?: string; [k: string]: unknown };
export interface Message {
  role: "user" | "assistant";
  content: string | Block[];
}

export interface Usage {
  inputTokens: number;
  outputTokens: number;
  requests: number;
}

export class ClaudeError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly retryable: boolean,
  ) {
    super(message);
    this.name = "ClaudeError";
  }
}

interface ApiResponse {
  content: Block[];
  stop_reason: string;
  stop_details?: { category?: string | null; explanation?: string } | null;
  usage?: {
    input_tokens?: number;
    output_tokens?: number;
    cache_read_input_tokens?: number;
    cache_creation_input_tokens?: number;
  };
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function post(body: Record<string, unknown>, timeoutMs: number): Promise<ApiResponse> {
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) throw new ClaudeError("ANTHROPIC_API_KEY is not set.", 0, false);
  for (let attempt = 0; ; attempt++) {
    let res: Response;
    try {
      res = await fetch(URL_, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-api-key": key,
          "anthropic-version": VERSION,
          "anthropic-beta": BETA,
        },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(timeoutMs),
        cache: "no-store",
      });
    } catch (e) {
      if (attempt >= 1) throw new ClaudeError(`Claude request failed: ${String(e)}`, 0, true);
      await sleep(2000);
      continue;
    }
    if (res.ok) return (await res.json()) as ApiResponse;
    const retryable = res.status === 408 || res.status === 409 || res.status === 429 || res.status >= 500;
    const detail = (await res.text()).slice(0, 500);
    if (!retryable || attempt >= 2 || res.headers.get("x-should-retry") === "false")
      throw new ClaudeError(`Claude API ${res.status}: ${detail}`, res.status, retryable);
    const wait = Number(res.headers.get("retry-after")) * 1000 || 2000 * 2 ** attempt;
    await sleep(Math.min(wait, 30_000));
  }
}

export interface CallOptions {
  system: string;
  messages: Message[];
  maxTokens: number;
  effort: "low" | "medium" | "high" | "xhigh";
  tools?: Array<Record<string, unknown>>;
  /** A JSON schema: the reply's text is then guaranteed to parse against it. */
  jsonSchema?: Record<string, unknown>;
  usage: Usage;
  /** Wall-clock budget for the whole call, including resumed turns. */
  deadline: number;
}

/** The text of the final answer. Throws on refusal, truncation or an exhausted budget. */
export async function callClaude(o: CallOptions): Promise<{ text: string; content: Block[] }> {
  const messages = [...o.messages];
  for (let turn = 0; turn < 5; turn++) {
    const left = o.deadline - Date.now();
    if (left < 15_000) throw new ClaudeError("Out of time for this run.", 0, true);
    const res = await post(
      {
        model: researchModel(),
        max_tokens: o.maxTokens,
        system: o.system,
        messages,
        fallbacks: "default",
        output_config: {
          effort: o.effort,
          ...(o.jsonSchema ? { format: { type: "json_schema", schema: o.jsonSchema } } : {}),
        },
        ...(o.tools ? { tools: o.tools } : {}),
      },
      Math.min(left - 5000, 280_000),
    );
    o.usage.requests += 1;
    o.usage.inputTokens +=
      (res.usage?.input_tokens ?? 0) +
      (res.usage?.cache_read_input_tokens ?? 0) +
      (res.usage?.cache_creation_input_tokens ?? 0);
    o.usage.outputTokens += res.usage?.output_tokens ?? 0;

    if (res.stop_reason === "pause_turn") {
      // The server-side tool loop paused. Re-send with the assistant turn
      // appended exactly as returned; the API resumes where it stopped.
      messages.push({ role: "assistant", content: res.content });
      continue;
    }
    if (res.stop_reason === "refusal")
      throw new ClaudeError(`The model declined this request (${res.stop_details?.category ?? "no category"}).`, 200, false);
    if (res.stop_reason === "max_tokens")
      throw new ClaudeError("The reply was cut off at the token limit; nothing from it is used.", 200, false);

    const text = res.content
      .filter((b) => b.type === "text" && typeof b.text === "string")
      .map((b) => b.text)
      .join("");
    return { text, content: res.content };
  }
  throw new ClaudeError("The research turn paused too many times.", 200, true);
}
