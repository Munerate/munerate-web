/**
 * The live view's data contract. It mirrors PodTorrent's network types
 * (dashboard/src/network-types.ts in the network repository): counts,
 * timings and money only — never prompt or response content, and machines
 * only under opaque ids.
 */

export type NodeKind = "compute" | "consumer";
export type NodeState = "serving" | "computing" | "degraded" | "offline";

export interface NetModel {
  id: string;
  quant?: string;
  pricePerMTokOut?: number;
  free?: boolean;
  qualityVerified?: boolean;
  slots?: number;
  freeSlots?: number;
}

export interface NetNode {
  /** Opaque and stable. Never an operator's own node id. */
  id: string;
  kind: NodeKind;
  state: NodeState;
  model?: string;
  models?: NetModel[];
  /** Pipeline stage range, when a model is split across machines. */
  layers?: [number, number];
  capacity?: { tokPerSec?: number };
  capacitySource?: "measured" | "declared";
  /** USD per million output tokens. */
  pricePerMTokOut?: number;
  qualityVerified?: boolean;
  label?: string;
  simulated: boolean;
}

export interface NetEdge {
  id: string;
  from: string;
  to: string;
  kind: "pipeline" | "serves";
  simulated: boolean;
}

export type NetEvent =
  | { t: number; type: "request_start"; requestId: string; consumerId?: string; route: string[]; model: string; tokensIn?: number }
  | { t: number; type: "first_token"; requestId: string; ms: number }
  | { t: number; type: "tokens"; requestId: string; hop: number; count: number }
  | { t: number; type: "request_end"; requestId: string; tokensOut: number; usd: number; tokensIn?: number; status?: number; durationMs?: number }
  | { t: number; type: "payment"; from: string; to: string; usd: number; reason: "inference" }
  | { t: number; type: "node_state"; nodeId: string; state: NodeState }
  | { t: number; type: "throughput"; nodeId: string; tokens: number; windowMs: number; requests?: number };

export interface Snapshot {
  t: number;
  nodes: NetNode[];
  edges: NetEdge[];
}

/** One request of this website's key while it is in flight, and briefly after. */
export interface LiveFlight {
  id: string;
  requestId: string | null;
  t0: number;
  nodeId: string;
  model: string;
  tokensInAbout: number;
  ttftMs: number | null;
  tokensSoFar: number;
  done: { t: number; status: number; tokensIn: number | null; tokensOut: number | null; usd: number | null } | null;
}

/** Other clients' activity on a machine right now: counts only, rounded upstream. */
export interface Traffic {
  nodeId: string;
  inFlight: number;
  /** Tokens streamed so far by requests still running, rounded to tens upstream. */
  tokens: number;
  /** Other clients' requests that ended in the last 20 seconds, so short ones between two readings still show. */
  ended: number;
}

/** What /api/network/feed returns to the browser. */
/** Everything this website has put through the network so far (src/lib/agent/totals.ts). */
export interface NetworkTotals {
  requests: number;
  tokensOut: number;
  usd: number;
}

export type FeedResponse =
  | { connected: false; agent: boolean; totals?: NetworkTotals | null }
  | { connected: true; agent: boolean; totals?: NetworkTotals | null; t: number; nodes: NetNode[]; edges: NetEdge[]; flights: LiveFlight[]; traffic: Traffic[] };

/** The id of this website's entry point in the scene. Not a machine. */
export const SELF = "self";
