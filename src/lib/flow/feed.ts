/**
 * Turns successive feed readings into a snapshot and events for the reducer.
 * Pure (the clock is passed in), so it can be tested without a browser.
 *
 * Three kinds of traffic come out of one reading:
 *   - this website's other requests in flight (other visitors' questions),
 *     drawn as they run from the changes between two readings;
 *   - the visitor's own request, which is NOT drawn from here: it is drawn
 *     from their own stream at full fidelity, so its flight is skipped;
 *   - everyone else's traffic: a token count per machine, nothing more.
 *
 * Ported from PodTorrent's dashboard (network/live.js, flightEvents).
 */
import { SELF, type FeedResponse, type LiveFlight, type NetEdge, type NetEvent, type NetNode, type Snapshot } from "./types";

const LEAD_MS = 60; // events are stamped this far ahead, so the next frame draws them
const STEP_MS = 50; // tokens that arrived between two readings are spread over the next interval in steps this long

interface Flying {
  route: string[];
  first: boolean;
  sent: number;
  ended: boolean;
  seen: number;
}

export interface FeedReader {
  /** Fold one reading in. Returns the snapshot to apply and the events it implies. */
  read(feed: Extract<FeedResponse, { connected: true }>, now: number): { snapshot: Snapshot; events: NetEvent[] };
  /** The visitor's own request is drawn from their stream: never from the feed. */
  skipFlight(id: string | null, requestId: string | null): void;
  reset(): void;
}

/** A machine's layer-split route, in layer order, for every machine on one. */
function chainsOf(edges: NetEdge[]): Map<string, string[]> {
  const next = new Map<string, string>();
  const prev = new Map<string, string>();
  for (const e of edges) {
    if (e.kind !== "pipeline") continue;
    next.set(e.from, e.to);
    prev.set(e.to, e.from);
  }
  const chains = new Map<string, string[]>();
  for (const id of new Set([...next.keys(), ...prev.keys()])) {
    let head = id;
    for (let guard = 0; prev.has(head) && guard < 64; guard++) head = prev.get(head)!;
    const chain = [head];
    while (next.has(chain[chain.length - 1]!) && chain.length < 64) chain.push(next.get(chain[chain.length - 1]!)!);
    chains.set(id, chain);
  }
  return chains;
}

export function createFeedReader(): FeedReader {
  const flying = new Map<string, Flying>();
  const skipIds = new Set<string>();
  const skipRequests = new Set<string>();
  /** Other clients' tokens last seen per machine, to turn a running count into a delta. */
  const lastTraffic = new Map<string, number>();
  /** Other clients' recently ended requests last seen per machine. */
  const lastEnded = new Map<string, number>();
  let first = true;
  let lastAt = 0;

  const skipped = (f: LiveFlight) => skipIds.has(f.id) || (f.requestId != null && skipRequests.has(f.requestId));

  return {
    reset() {
      flying.clear();
      lastTraffic.clear();
      lastEnded.clear();
      first = true;
      lastAt = 0;
    },
    skipFlight(id, requestId) {
      if (id) skipIds.add(id);
      if (requestId) skipRequests.add(requestId);
      for (const set of [skipIds, skipRequests]) if (set.size > 500) set.delete(set.values().next().value!);
    },
    read(feed, now) {
      // This website is the one entry point; it is not a machine and carries no trust claim.
      const self: NetNode = { id: SELF, kind: "consumer", state: "serving", simulated: false };
      const machines = feed.nodes.filter((n) => n.kind === "compute" && n.id !== SELF);
      const snapshot: Snapshot = { t: now, nodes: [...machines, self], edges: feed.edges.filter((e) => e.kind === "pipeline") };
      const known = new Set(machines.map((n) => n.id));
      const chains = chainsOf(snapshot.edges);

      const at = now + LEAD_MS;
      const span = Math.max(200, Math.min(1500, lastAt ? now - lastAt : 1000));
      const events: NetEvent[] = [];

      for (const f of feed.flights) {
        if (skipped(f) || !known.has(f.nodeId)) continue;
        let s = flying.get(f.id);
        if (!s) {
          // On the first reading, what has already ended is history, and what is running starts from where it is.
          s = { route: chains.get(f.nodeId) ?? [f.nodeId], first: false, sent: first ? f.tokensSoFar : 0, ended: first && !!f.done, seen: now };
          flying.set(f.id, s);
          if (s.ended) continue;
          events.push({ t: at, type: "request_start", requestId: f.id, consumerId: SELF, route: s.route, model: f.model, tokensIn: f.tokensInAbout });
        }
        s.seen = now;
        if (s.ended) continue;
        const ok = !f.done || f.done.status === 200;
        const total = !ok ? s.sent : f.done ? Math.max(f.done.tokensOut ?? 0, s.sent) : f.tokensSoFar;
        let last = at;
        if (total > s.sent || (f.ttftMs != null && ok)) {
          if (!s.first) {
            s.first = true;
            events.push({ t: at, type: "first_token", requestId: f.id, ms: f.ttftMs ?? Math.max(0, now - f.t0) });
          }
          const add = total - s.sent;
          const steps = Math.max(1, Math.min(add, Math.round(span / STEP_MS)));
          let given = 0;
          for (let i = 0; i < steps && add > 0; i++) {
            const upTo = Math.round(((i + 1) / steps) * add);
            if (upTo === given) continue;
            last = Math.round(at + (i * span) / steps);
            for (let hop = 1; hop <= s.route.length; hop++) events.push({ t: last, type: "tokens", requestId: f.id, hop, count: upTo - given });
            given = upTo;
          }
          s.sent = total;
        }
        if (f.done) {
          s.ended = true;
          const usd = ok ? (f.done.usd ?? 0) : 0;
          events.push({
            t: last + 20,
            type: "request_end",
            requestId: f.id,
            tokensOut: ok ? total : 0,
            usd,
            tokensIn: f.done.tokensIn ?? undefined,
            status: f.done.status,
            durationMs: Math.max(0, f.done.t - f.t0),
          });
          if (usd > 0) events.push({ t: last + 20, type: "payment", from: SELF, to: s.route[0]!, usd, reason: "inference" });
        }
      }
      for (const [id, s] of flying) if (now - s.seen > 60_000) flying.delete(id);

      // Other clients: the count per machine is a running total while their requests fly. A rise is tokens served
      // since the last reading; a fall means those requests ended, so the baseline starts again.
      const seenNow = new Set<string>();
      for (const x of feed.traffic) {
        if (!known.has(x.nodeId)) continue;
        seenNow.add(x.nodeId);
        const before = lastTraffic.get(x.nodeId);
        const tokens = Math.max(0, x.tokens);
        lastTraffic.set(x.nodeId, tokens);
        const delta = before == null ? 0 : tokens > before ? tokens - before : 0;
        // `ended` is a 20-second window, so only a rise is news: requests that finished since the last reading.
        const endedBefore = lastEnded.get(x.nodeId) ?? 0;
        const ended = Math.max(0, x.ended ?? 0);
        lastEnded.set(x.nodeId, ended);
        const finished = ended > endedBefore ? ended - endedBefore : 0;
        if (first) continue;
        // A machine with other requests in flight is busy even before a token shows.
        if (delta > 0 || finished > 0 || x.inFlight > 0)
          events.push({ t: at, type: "throughput", nodeId: x.nodeId, tokens: delta, windowMs: span, requests: finished || undefined });
      }
      for (const id of [...lastTraffic.keys()]) if (!seenNow.has(id)) lastTraffic.delete(id);
      for (const id of [...lastEnded.keys()]) if (!seenNow.has(id)) lastEnded.delete(id);

      first = false;
      lastAt = now;
      events.sort((a, b) => a.t - b.t);
      return { snapshot, events };
    },
  };
}
