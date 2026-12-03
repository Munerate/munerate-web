"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { MAX_QUESTION_CHARS, STARTERS } from "@/lib/agent/starters";
import {
  SIM_ANSWER,
  createLiveController,
  fmtCount,
  secs,
  shortModel,
  usdFine,
  type FeedResponse,
  type NetworkTotals,
  type FinishedCall,
  type LiveController,
  type LiveState,
} from "@/lib/flow";
import styles from "./LiveNetwork.module.css";

/**
 * The live network view: a plate panel with the Flow picture, a readout, a
 * line per finished call, and a conversation with an agent whose answers run
 * on a machine on the PodTorrent network. The visitor's own request is drawn
 * from their own stream; everything else comes from the network feed.
 *
 * Truth rules this component keeps:
 *   - Amounts are what the network metered. The word is "metered", never
 *     "earning" or "paid": the copy must hold before and after PodTorrent
 *     payouts go live, and the legal disclaimer carries the payout status.
 *   - When the feed is not there the panel says "not connected". A simulated
 *     request is only ever played on request and is labelled as such.
 *   - With motion reduced nothing travels; the still picture, the readout
 *     and the list of calls carry the same information.
 */

interface Message {
  id: number;
  role: "user" | "assistant" | "note";
  content: string;
  simulated?: boolean;
  pending?: boolean;
}

type AgentEvent =
  | { type: "route"; nodeId: string | null; flightId: string | null; requestId: string | null; model: string; tokensInAbout?: number }
  | { type: "first"; ms: number }
  | { type: "delta"; text: string }
  | { type: "end"; status: number; tokensIn: number | null; tokensOut: number; durationMs: number; usd: number | null }
  | { type: "error"; code: string; message: string; status?: number };

const EMPTY: LiveState = {
  mode: "connecting",
  agent: false,
  stats: { rate: 0, flying: 0, calls: 0, tokens: 0, usd: 0, machines: 0, online: 0, busyElsewhere: 0, slots: 0, slotsFree: 0 },
  machines: [],
};

const PILL: Record<LiveState["mode"], string> = {
  connecting: "Connecting",
  live: "Live",
  offline: "Not connected",
  simulated: "Simulated",
};

/** Totals stored before this visit began; this page adds what it sees to them. */
let baseTotals: NetworkTotals | null = null;
const baseListeners = new Set<() => void>();

const fetchFeed = async (): Promise<FeedResponse> => {
  const res = await fetch("/api/network/feed", { headers: { Accept: "application/json" } });
  if (!res.ok) throw new Error(`feed ${res.status}`);
  const body = (await res.json()) as FeedResponse;
  // Taken once, on the first answer: later calls are counted by the scene itself.
  if (!baseTotals && body.totals) {
    baseTotals = body.totals;
    baseListeners.forEach((fn) => fn());
  }
  return body;
};

const plural = (n: number, one: string, many = one + "s") => `${fmtCount(n)} ${n === 1 ? one : many}`;

/** What the network is doing, in one plain sentence. */
function summary(s: LiveState): string {
  const { stats: t, mode } = s;
  if (mode === "connecting") return "Connecting to the network…";
  if (mode === "offline") return "Live view not connected.";
  const parts = [`${plural(t.online, "machine")} online`];
  if (t.machines > t.online) parts.push(`${fmtCount(t.machines - t.online)} offline`);
  if (t.slots > 0) parts.push(`${fmtCount(t.slotsFree)} of ${plural(t.slots, "slot")} free`);
  parts.push(`${plural(t.flying, "request")} in flight`);
  if (t.busyElsewhere > 0) parts.push(`${plural(t.busyElsewhere, "machine")} serving other clients`);
  return (mode === "simulated" ? "Simulated: " : "") + parts.join(" · ");
}

export default function LiveNetwork() {
  const hostRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const controller = useRef<LiveController | null>(null);
  const logRef = useRef<HTMLDivElement>(null);
  const seq = useRef(0);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const abort = useRef<AbortController | null>(null);

  const [state, setState] = useState<LiveState>(EMPTY);
  const [calls, setCalls] = useState<FinishedCall[]>([]);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [announce, setAnnounce] = useState("");

  useEffect(() => {
    const host = hostRef.current;
    const canvas = canvasRef.current;
    if (!host || !canvas) return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const c = createLiveController({
      canvas,
      host,
      fetchFeed,
      reduced: mq.matches,
      selfLabel: "This website",
      onState: setState,
      onCall: (call) => {
        setCalls((list) => [call, ...list].slice(0, 6));
        setAnnounce(
          call.ok
            ? `${call.simulated ? "Simulated request" : "Request"} finished on ${call.machine}: ${fmtCount(call.tokens)} tokens in ${secs(call.ms)}${
                call.usd ? `, ${usdFine(call.usd)} metered` : ""
              }.`
            : `${call.simulated ? "Simulated request" : "Request"} failed on ${call.machine}.`,
        );
      },
    });
    controller.current = c;
    const onChange = () => c.setReduced(mq.matches);
    mq.addEventListener("change", onChange);
    const pending = timers.current;
    return () => {
      mq.removeEventListener("change", onChange);
      pending.forEach(clearTimeout);
      abort.current?.abort();
      c.destroy();
      controller.current = null;
    };
  }, []);

  // Keep the newest words in view inside the conversation, without moving the page.
  useEffect(() => {
    const el = logRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages]);

  const mode = state.mode;
  useEffect(() => {
    if (mode === "live") setAnnounce("Live view connected.");
    else if (mode === "offline") setAnnounce("Live view not connected.");
    else if (mode === "simulated") setAnnounce("Showing a simulated request. This is not live data.");
  }, [mode]);

  const patch = (id: number, fn: (m: Message) => Message) => setMessages((list) => list.map((m) => (m.id === id ? fn(m) : m)));

  const ask = useCallback(
    async (question: string) => {
      const q = question.trim().slice(0, MAX_QUESTION_CHARS);
      const c = controller.current;
      if (!q || busy || !c) return;
      const history = messages.filter((m) => m.role !== "note" && !m.simulated && !m.pending && m.content).map(({ role, content }) => ({ role, content }));
      const answerId = ++seq.current + 1;
      seq.current = answerId;
      setMessages((list) => [...list, { id: answerId - 1, role: "user", content: q }, { id: answerId, role: "assistant", content: "", pending: true }]);
      setInput("");
      setBusy(true);

      const own = c.beginOwn();
      const t0 = Date.now();
      let finished = false;
      let got = 0;
      const stop = (status: number, note?: string) => {
        if (finished) return;
        finished = true;
        own.end({ status, tokensOut: got, durationMs: Date.now() - t0, usd: null });
        // An answer cut short keeps what arrived; an empty one is replaced by the reason.
        setMessages((list) =>
          list.flatMap((m) => {
            if (m.id !== answerId) return [m];
            const kept = m.content ? [{ ...m, pending: false }] : [];
            return note ? [...kept, { id: answerId + 0.5, role: "note" as const, content: note }] : kept;
          }),
        );
      };

      try {
        abort.current = new AbortController();
        const res = await fetch("/api/agent", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ messages: [...history, { role: "user", content: q }] }),
          signal: abort.current.signal,
        });
        if (!res.ok || !res.body) {
          const err = (await res.json().catch(() => null)) as { error?: { message?: string } } | null;
          stop(res.status, err?.error?.message ?? "The agent could not answer just now.");
          return;
        }
        const reader = res.body.getReader();
        const dec = new TextDecoder();
        let buf = "";
        const handle = (e: AgentEvent) => {
          if (e.type === "route") own.route(e);
          else if (e.type === "first") own.first(e.ms);
          else if (e.type === "delta") {
            got++;
            own.tokens(1);
            patch(answerId, (m) => ({ ...m, content: m.content + e.text }));
          } else if (e.type === "end") {
            finished = true;
            own.end({ status: e.status, tokensOut: e.tokensOut, tokensIn: e.tokensIn ?? undefined, durationMs: e.durationMs, usd: e.usd });
            patch(answerId, (m) => ({ ...m, pending: false, content: m.content || "(The machine returned an empty answer.)" }));
          } else if (e.type === "error") stop(e.status ?? 502, e.message);
        };
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          buf += dec.decode(value, { stream: true });
          let cut: number;
          while ((cut = buf.indexOf("\n\n")) >= 0) {
            const line = buf.slice(0, cut).trim();
            buf = buf.slice(cut + 2);
            if (!line.startsWith("data:")) continue;
            try {
              handle(JSON.parse(line.slice(5)) as AgentEvent);
            } catch {
              /* a malformed event is skipped; the stream carries on */
            }
          }
        }
        stop(502, "The connection closed before the answer finished.");
      } catch {
        stop(0, "The connection was lost before the answer finished.");
      } finally {
        setBusy(false);
      }
    },
    [busy, messages],
  );

  const simulate = useCallback(() => {
    const c = controller.current;
    if (!c || busy) return;
    const id = ++seq.current + 1;
    seq.current = id;
    setBusy(true);
    setMessages((list) => [
      ...list,
      { id: id - 1, role: "user", content: STARTERS[0], simulated: true },
      { id, role: "assistant", content: "", simulated: true, pending: true },
    ]);
    const { words, endAt } = c.playSimulated();
    const now = Date.now();
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) {
      // No typing effect: the whole answer at once, when the simulated request ends.
      timers.current.push(setTimeout(() => patch(id, (m) => ({ ...m, content: SIM_ANSWER })), Math.max(0, (words[0]?.t ?? now) - now)));
    } else {
      for (const w of words) timers.current.push(setTimeout(() => patch(id, (m) => ({ ...m, content: m.content + w.text })), Math.max(0, w.t - now)));
    }
    timers.current.push(
      setTimeout(() => {
        patch(id, (m) => ({ ...m, pending: false }));
        setBusy(false);
      }, Math.max(0, endAt - now) + 60),
    );
  }, [busy]);

  const live = mode === "live";
  const canAsk = live && state.agent;
  const offline = mode === "offline" || mode === "simulated";
  const s = state.stats;
  const [base, setBase] = useState<NetworkTotals | null>(baseTotals);
  useEffect(() => {
    const update = () => setBase(baseTotals);
    baseListeners.add(update);
    update();
    return () => {
      baseListeners.delete(update);
    };
  }, []);
  // Simulated figures never mix with real totals.
  const carried = mode === "simulated" ? null : base;

  return (
    <div ref={hostRef} className={`plate ${styles.panel}`} data-mode={mode}>
      <div className={styles.stage}>
        <div className={styles.head}>
          <span className={styles.pill} data-mode={mode}>
            <i aria-hidden="true" />
            {PILL[mode]}
          </span>
          <p className={styles.summary}>{summary(state)}</p>
        </div>

        <div className={styles.canvasWrap}>
          <canvas ref={canvasRef} className={styles.canvas} aria-hidden="true" />
          {mode === "simulated" ? (
            <span className={styles.watermark} aria-hidden="true">
              Simulated · not live data
            </span>
          ) : null}
          {mode === "offline" || mode === "connecting" ? (
            <div className={styles.cover}>
              {mode === "offline" ? (
                <>
                  <p className={styles.coverTitle}>Live view not connected</p>
                  <p className={styles.coverText}>
                    This page is not receiving data from the network right now, so there is nothing real to show. You can
                    play a simulated request to see how a question travels. It is not live data.
                  </p>
                  <button type="button" className={styles.button} onClick={simulate} disabled={busy}>
                    Play a simulated request
                  </button>
                </>
              ) : (
                <p className={styles.coverText}>Connecting to the network…</p>
              )}
            </div>
          ) : null}
        </div>

        <dl className={styles.readout} aria-label={mode === "simulated" ? "Simulated figures, since you opened this page" : carried ? "All questions answered through this website" : "Since you opened this page"}>
          <div>
            <dt>Tokens / second</dt>
            <dd className="num">{s.rate < 0.5 ? "0" : fmtCount(s.rate)}</dd>
          </div>
          <div>
            <dt>Requests</dt>
            <dd className="num">{fmtCount(s.calls + (carried?.requests ?? 0))}</dd>
          </div>
          <div>
            <dt>Tokens out</dt>
            <dd className="num">{fmtCount(s.tokens + (carried?.tokensOut ?? 0))}</dd>
          </div>
          <div className={styles.money}>
            <dt>Metered, US dollars</dt>
            <dd className="num">{usdFine(s.usd + (carried?.usd ?? 0))}</dd>
          </div>
        </dl>

        <ul className={styles.legend}>
          <li>
            <i className={styles.dotToken} aria-hidden="true" />
            Prompt out, tokens back
          </li>
          <li>
            <i className={styles.dotMoney} aria-hidden="true" />
            Cost, metered to the machine
          </li>
          <li>
            <i className={styles.dotOther} aria-hidden="true" />
            Other clients’ traffic, as a count only
          </li>
        </ul>
      </div>

      <div className={styles.agent}>
        <p className={`eyebrow ${styles.agentTitle}`}>Ask the network</p>
        <div ref={logRef} className={styles.log} role="log" aria-label="Conversation" aria-live="off" tabIndex={0}>
          {messages.length === 0 ? (
            <p className={styles.empty}>
              {canAsk
                ? "Ask a question. It is answered by an open model on an independently owned machine, and you can watch the request run."
                : mode === "connecting"
                  ? "Connecting…"
                  : live
                    ? "The agent is not connected in this build. The machines shown are live."
                    : "The agent is not connected in this build."}
            </p>
          ) : (
            messages.map((m) => (
              <div key={m.id} className={styles.msg} data-role={m.role}>
                <span className={styles.who}>
                  {m.role === "user" ? "You" : m.role === "assistant" ? "Machine" : "Notice"}
                  {m.simulated ? " · simulated" : ""}
                </span>
                <p>
                  {m.content}
                  {m.pending ? <span className={styles.caret} aria-hidden="true" /> : null}
                  {m.pending && !m.content ? <span className="sr-only">Waiting for the first token…</span> : null}
                </p>
              </div>
            ))
          )}
        </div>

        {canAsk ? (
          <div className={styles.starters}>
            {STARTERS.map((q) => (
              <button key={q} type="button" className={styles.chip} onClick={() => void ask(q)} disabled={busy}>
                {q}
              </button>
            ))}
          </div>
        ) : null}

        <form
          className={styles.form}
          onSubmit={(e) => {
            e.preventDefault();
            void ask(input);
          }}
        >
          <label className="sr-only" htmlFor="live-question">
            Your question
          </label>
          <input
            id="live-question"
            className={styles.input}
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            maxLength={MAX_QUESTION_CHARS}
            placeholder={canAsk ? "Ask about Munerate or PodTorrent" : "Not connected"}
            autoComplete="off"
            enterKeyHint="send"
            disabled={!canAsk || busy}
            aria-describedby="live-notice"
          />
          <button type="submit" className={styles.button} disabled={!canAsk || busy || !input.trim()}>
            {busy && canAsk ? "Running…" : "Ask"}
          </button>
        </form>
        {offline && messages.length > 0 ? (
          <button type="button" className={styles.buttonGhost} onClick={simulate} disabled={busy}>
            Play another simulated request
          </button>
        ) : null}

        <p id="live-notice" className={styles.notice}>
          Your question is sent to an independently owned machine on the PodTorrent network, which processes it to answer.
          Do not include personal or confidential information. This website does not store your question or the answer.
          Answers come from an open model and may be wrong. Not advice.
        </p>
      </div>

      <div className={styles.ledger}>
        <div className="table-scroll">
          <table className={styles.table}>
            <caption className={styles.caption}>
              {mode === "simulated" ? "Simulated calls — not live data" : "Finished calls from this website, newest first"}
            </caption>
            <thead>
              <tr>
                <th scope="col">Time</th>
                <th scope="col">Machine</th>
                <th scope="col" className={styles.wide}>
                  Model
                </th>
                <th scope="col" className={styles.wide}>
                  In
                </th>
                <th scope="col">Out</th>
                <th scope="col" className={styles.wide}>
                  First token
                </th>
                <th scope="col">Total</th>
                <th scope="col" className={styles.wide}>
                  Speed
                </th>
                <th scope="col">Metered</th>
              </tr>
            </thead>
            <tbody>
              {calls.length === 0 ? (
                <tr>
                  <td colSpan={9} className={styles.none}>
                    No calls yet since you opened this page.
                  </td>
                </tr>
              ) : (
                calls.map((c) => {
                  const stream = c.ms - (c.ttftMs ?? 0);
                  return (
                    <tr key={c.id} data-bad={c.ok ? undefined : ""}>
                      <td className="num">{new Date(c.t).toLocaleTimeString("en-GB")}</td>
                      <td>
                        {c.machine}
                        {c.hops > 1 ? ` +${c.hops - 1}` : ""}
                      </td>
                      <td className={styles.wide}>{shortModel(c.model)}</td>
                      <td className={`num ${styles.wide}`}>{c.tokensIn != null ? (c.tokensInExact ? "" : "~") + fmtCount(c.tokensIn) : "–"}</td>
                      <td className="num">{c.ok ? fmtCount(c.tokens) : "–"}</td>
                      <td className={`num ${styles.wide}`}>{secs(c.ttftMs)}</td>
                      <td className="num">{secs(c.ms)}</td>
                      <td className={`num ${styles.wide}`}>{c.ok && c.tokens > 1 && stream > 0 ? `${Math.round((c.tokens * 1000) / stream)} tok/s` : "–"}</td>
                      <td className={`num ${styles.usd}`}>{c.ok ? (c.usd ? usdFine(c.usd) : "–") : `failed${c.status ? " " + c.status : ""}`}</td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {state.machines.length > 0 ? (
          <details className={styles.machines}>
            <summary>
              {mode === "simulated" ? "Simulated machines" : "Machines"} ({fmtCount(s.machines)})
            </summary>
            <ul>
              {state.machines.map((m) => (
                <li key={m.id}>
                  <span>{m.name}</span>
                  <span>{[m.state, m.model, m.price, m.speed].filter(Boolean).join(" · ")}</span>
                </li>
              ))}
              {s.machines > state.machines.length ? <li>and {fmtCount(s.machines - state.machines.length)} more</li> : null}
            </ul>
          </details>
        ) : null}

        <p className={styles.foot}>
          PodTorrent is live and open to any machine. Amounts are metered in US dollars at each machine’s own price. Machines are shown under opaque ids; operators are not named. Counts, timings and costs are the
          network’s own. In the picture a particle can stand for several tokens, and how fast it crosses is fixed.
        </p>
      </div>

      <p className="sr-only" role="status" aria-live="polite">
        {announce}
      </p>
    </div>
  );
}
