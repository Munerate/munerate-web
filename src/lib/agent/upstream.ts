/**
 * The server's one door to the PodTorrent gateway: configuration, the network
 * feed (memoised so many visitors share one upstream call) and helpers the
 * agent route uses to find its own request among the flights.
 *
 * The API key never leaves the server. Neither does a machine's real node id:
 * the gateway's own `X-PodTorrent-Node` header is not forwarded anywhere, and
 * what reaches the browser is rebuilt field by field below.
 */
import "server-only";
import { readTotals } from "@/lib/agent/totals";
import type { FeedResponse, LiveFlight, NetEdge, NetModel, NetNode, NodeState, Traffic } from "@/lib/flow/types";

export interface Upstream {
  url: string;
  key: string;
}

export function upstream(): Upstream | null {
  const key = process.env.PODTORRENT_API_KEY;
  if (!key) return null;
  return { url: (process.env.PODTORRENT_API_URL || "https://api.podtorrent.com").replace(/\/+$/, ""), key };
}

/** The model the agent asks for. There is no default: unset means the agent is not configured. */
export const agentModel = (): string | null => process.env.AGENT_MODEL || null;

export const agentConfigured = (): boolean => !!upstream() && !!agentModel();

type Live = Extract<FeedResponse, { connected: true }>;

const num = (v: unknown): number | undefined => (typeof v === "number" && Number.isFinite(v) ? v : undefined);
const str = (v: unknown): string | undefined => (typeof v === "string" && v ? v.slice(0, 160) : undefined);
const STATES: readonly NodeState[] = ["serving", "computing", "degraded", "offline"];
const rec = (v: unknown): Record<string, unknown> | null => (v && typeof v === "object" ? (v as Record<string, unknown>) : null);

/** Rebuilds the upstream payload from known fields only. Labels (which can be real node ids) are dropped. */
function sanitise(raw: unknown): Omit<Live, "connected" | "agent"> | null {
  const d = rec(raw);
  if (!d || !Array.isArray(d.nodes)) return null;
  const nodes: NetNode[] = [];
  for (const x of d.nodes.slice(0, 2000)) {
    const n = rec(x);
    const id = n && str(n.id);
    if (!n || !id || (n.kind !== undefined && n.kind !== "compute")) continue;
    const models: NetModel[] = [];
    for (const y of Array.isArray(n.models) ? n.models.slice(0, 24) : []) {
      const m = rec(y);
      const mid = m && str(m.id);
      if (!m || !mid) continue;
      models.push({
        id: mid,
        quant: str(m.quant),
        pricePerMTokOut: num(m.pricePerMTokOut),
        free: m.free === true || undefined,
        qualityVerified: m.qualityVerified === true || undefined,
        slots: num(m.slots),
        freeSlots: num(m.freeSlots),
      });
    }
    const cap = rec(n.capacity);
    const layers = Array.isArray(n.layers) && n.layers.length === 2 && num(n.layers[0]) != null && num(n.layers[1]) != null ? ([n.layers[0], n.layers[1]] as [number, number]) : undefined;
    nodes.push({
      id,
      kind: "compute",
      state: STATES.includes(n.state as NodeState) ? (n.state as NodeState) : "serving",
      model: str(n.model),
      models,
      layers,
      capacity: cap && num(cap.tokPerSec) != null ? { tokPerSec: num(cap.tokPerSec) } : undefined,
      capacitySource: n.capacitySource === "measured" || n.capacitySource === "declared" ? n.capacitySource : undefined,
      pricePerMTokOut: num(n.pricePerMTokOut),
      qualityVerified: n.qualityVerified === true || undefined,
      simulated: false,
    });
  }
  const edges: NetEdge[] = [];
  for (const x of Array.isArray(d.edges) ? d.edges.slice(0, 4000) : []) {
    const e = rec(x);
    const id = e && str(e.id);
    const from = e && str(e.from);
    const to = e && str(e.to);
    if (e && id && from && to && e.kind === "pipeline") edges.push({ id, from, to, kind: "pipeline", simulated: false });
  }
  const flights: LiveFlight[] = [];
  for (const x of Array.isArray(d.flights) ? d.flights.slice(0, 500) : []) {
    const f = rec(x);
    const id = f && str(f.id);
    const nodeId = f && str(f.nodeId);
    if (!f || !id || !nodeId) continue;
    const done = rec(f.done);
    flights.push({
      id,
      requestId: str(f.requestId) ?? null,
      t0: num(f.t0) ?? 0,
      nodeId,
      model: str(f.model) ?? "",
      tokensInAbout: num(f.tokensInAbout) ?? 0,
      ttftMs: num(f.ttftMs) ?? null,
      tokensSoFar: num(f.tokensSoFar) ?? 0,
      done: done
        ? { t: num(done.t) ?? 0, status: num(done.status) ?? 0, tokensIn: num(done.tokensIn) ?? null, tokensOut: num(done.tokensOut) ?? null, usd: num(done.usd) ?? null }
        : null,
    });
  }
  const traffic: Traffic[] = [];
  for (const x of Array.isArray(d.traffic) ? d.traffic.slice(0, 2000) : []) {
    const t = rec(x);
    const nodeId = t && str(t.nodeId);
    if (t && nodeId) traffic.push({ nodeId, inFlight: num(t.inFlight) ?? 0, tokens: num(t.tokens) ?? 0, ended: num(t.ended) ?? 0 });
  }
  return { t: num(d.t) ?? Date.now(), nodes, edges, flights, traffic };
}

let memo: { at: number; value: Promise<Omit<Live, "connected" | "agent"> | null> } | null = null;

/**
 * The network feed, or null when it cannot be had (no key, endpoint missing,
 * upstream down). Readings younger than `maxAgeMs` are shared, so however
 * many visitors are watching, this instance asks upstream about once a second.
 * The gateway refuses reads less than 250 ms apart, so no caller asks for
 * anything fresher than 300 ms.
 */
export function readFeed(maxAgeMs = 900): Promise<Omit<Live, "connected" | "agent"> | null> {
  const up = upstream();
  if (!up) return Promise.resolve(null);
  const now = Date.now();
  if (memo && now - memo.at < Math.max(300, maxAgeMs)) return memo.value;
  const value = (async () => {
    try {
      const res = await fetch(`${up.url}/v0/network/feed`, {
        headers: { Authorization: `Bearer ${up.key}`, Accept: "application/json" },
        cache: "no-store",
        signal: AbortSignal.timeout(4000),
      });
      if (!res.ok) return null;
      return sanitise(await res.json());
    } catch {
      return null;
    }
  })();
  memo = { at: now, value };
  return value;
}

export async function feedResponse(): Promise<FeedResponse> {
  const agent = agentConfigured();
  const [feed, totals] = await Promise.all([readFeed(), readTotals()]);
  return feed ? { connected: true, agent, totals, ...feed } : { connected: false, agent, totals };
}
