/**
 * Scene state and the reducer that folds snapshots and events into it.
 * Pure: no DOM, no clock. The renderer draws the scene and the effects each
 * batch of events returns; nothing moves on screen without an effect from
 * here. Ported from PodTorrent's dashboard (network/reduce.js).
 */
import type { NetEdge, NetEvent, NetNode, Snapshot } from "./types";

export type SceneNode = NetNode & {
  /** Requests of this website's key in flight on it. */
  active: number;
  tokens: number;
  usdIn: number;
  busyUntil: number;
  /** How many snapshots have confirmed it connected: the idle "seen" tick. */
  seen: number;
};

export interface SceneRequest {
  id: string;
  consumerId?: string;
  route: string[];
  model: string;
  t0: number;
  ttftMs?: number;
  tokens: number;
  usd?: number;
  t1?: number;
  tokensIn?: number;
  tokensInExact?: boolean;
  status?: number;
  durationMs?: number;
}

export type Effect =
  | { kind: "flow"; from: string | null; to: string | null; count: number; unit: "tok" | "usd"; requestId?: string; t: number }
  | { kind: "start" | "first" | "end"; requestId: string; t: number };

export interface Scene {
  nodes: Map<string, SceneNode>;
  edges: Map<string, NetEdge>;
  requests: Map<string, SceneRequest>;
  simulated: boolean;
  t: number;
  totals: { tokens: number; usd: number; requests: number };
}

const MAX_REQUESTS = 400;

export function createScene(): Scene {
  return { nodes: new Map(), edges: new Map(), requests: new Map(), simulated: false, t: 0, totals: { tokens: 0, usd: 0, requests: 0 } };
}

/** Replaces nodes and edges; a node that is still there keeps its running counters. */
export function applySnapshot(scene: Scene, snap: Snapshot): void {
  const old = scene.nodes;
  scene.nodes = new Map();
  for (const n of snap.nodes) {
    const prev = old.get(n.id);
    scene.nodes.set(n.id, {
      ...n,
      active: prev?.active ?? 0,
      tokens: prev?.tokens ?? 0,
      usdIn: prev?.usdIn ?? 0,
      busyUntil: prev?.busyUntil ?? 0,
      seen: (prev?.seen ?? 0) + (n.state === "offline" ? 0 : 1),
    });
  }
  scene.edges = new Map(snap.edges.filter((e) => scene.nodes.has(e.from) && scene.nodes.has(e.to)).map((e) => [e.id, e]));
  scene.t = Math.max(scene.t, snap.t);
  scene.simulated = snap.nodes.some((n) => n.simulated);
}

/** The path a request's tokens take: out through the route and back. null = a party that is not shown. */
export function pathOf(r: Pick<SceneRequest, "consumerId" | "route">): (string | null)[] {
  const end = r.consumerId ?? null;
  return [end, ...r.route, end];
}

/** What a node looks like now: offline wins, then computing while it has work. */
export function displayState(n: SceneNode, t: number): NetNode["state"] {
  if (n.state === "offline") return "offline";
  if (n.kind === "compute" && (n.active > 0 || t < n.busyUntil)) return "computing";
  return n.state;
}

export function applyEvents(scene: Scene, events: NetEvent[]): Effect[] {
  const fx: Effect[] = [];
  const bump = (ids: string[], d: number) => {
    for (const id of ids) {
      const n = scene.nodes.get(id);
      if (n) n.active = Math.max(0, n.active + d);
    }
  };
  for (const e of events) {
    scene.t = Math.max(scene.t, e.t);
    switch (e.type) {
      case "request_start": {
        if (scene.requests.has(e.requestId)) break;
        scene.requests.set(e.requestId, { id: e.requestId, consumerId: e.consumerId, route: e.route, model: e.model, t0: e.t, tokens: 0, tokensIn: e.tokensIn });
        bump(e.route, 1);
        scene.totals.requests++;
        fx.push({ kind: "start", requestId: e.requestId, t: e.t });
        break;
      }
      case "first_token": {
        const r = scene.requests.get(e.requestId);
        if (r && r.ttftMs == null) {
          r.ttftMs = e.ms;
          fx.push({ kind: "first", requestId: e.requestId, t: e.t });
        }
        break;
      }
      case "tokens": {
        const r = scene.requests.get(e.requestId);
        if (!r) break;
        const path = pathOf(r);
        const from = path[e.hop];
        const to = path[e.hop + 1];
        if (from === undefined || to === undefined) break;
        if (e.hop === path.length - 2) {
          // the last segment: tokens delivered
          r.tokens += e.count;
          scene.totals.tokens += e.count;
          const head = scene.nodes.get(r.route[r.route.length - 1] ?? "");
          if (head) head.tokens += e.count;
        }
        fx.push({ kind: "flow", from, to, count: e.count, unit: "tok", requestId: e.requestId, t: e.t });
        break;
      }
      case "request_end": {
        const r = scene.requests.get(e.requestId);
        if (!r || r.t1 != null) break;
        // Counts that never arrived as token events (a request seen only at its end) are still counted.
        const missing = Math.max(0, e.tokensOut - r.tokens);
        if (missing) {
          scene.totals.tokens += missing;
          const head = scene.nodes.get(r.route[r.route.length - 1] ?? "");
          if (head) head.tokens += missing;
        }
        r.tokens = Math.max(e.tokensOut, 0);
        r.usd = e.usd;
        r.t1 = e.t;
        r.status = e.status;
        r.durationMs = e.durationMs;
        if (e.tokensIn != null) {
          r.tokensIn = e.tokensIn;
          r.tokensInExact = true;
        }
        bump(r.route, -1);
        fx.push({ kind: "end", requestId: e.requestId, t: e.t });
        break;
      }
      case "payment": {
        const to = scene.nodes.get(e.to);
        if (to) to.usdIn += e.usd;
        scene.totals.usd += e.usd;
        fx.push({ kind: "flow", from: e.from || null, to: e.to, count: e.usd, unit: "usd", t: e.t });
        break;
      }
      case "node_state": {
        const n = scene.nodes.get(e.nodeId);
        if (n) {
          n.state = e.state;
          if (e.state === "offline") n.active = 0;
        }
        break;
      }
      case "throughput": {
        const n = scene.nodes.get(e.nodeId);
        if (!n) break;
        n.tokens += e.tokens;
        n.busyUntil = Math.max(n.busyUntil, e.t + Math.min(3000, e.windowMs));
        scene.totals.tokens += e.tokens;
        // A request that came and went between two readings has no token count: it still shows, as a single pulse.
        if (e.tokens > 0 || e.requests) fx.push({ kind: "flow", from: e.nodeId, to: null, count: e.tokens, unit: "tok", t: e.t });
        break;
      }
    }
  }
  if (scene.requests.size > MAX_REQUESTS) {
    for (const [id, r] of scene.requests) {
      if (scene.requests.size <= MAX_REQUESTS) break;
      if (r.t1 != null) scene.requests.delete(id);
    }
  }
  return fx;
}
