/**
 * A simulated network, for when the live view is not connected. Everything
 * it produces is flagged `simulated: true`, and the interface labels it
 * SIMULATED throughout. The names, model and price below are placeholders
 * chosen to be obviously not real; they describe no actual machine.
 */
import { SELF, type NetEvent, type NetNode, type Snapshot } from "./types";

export const SIM_MODEL = "simulated-model";
/** A placeholder price so the cost has something to travel as. Not a real price. */
const SIM_PRICE = 1;

export const SIM_ANSWER =
  "This is a simulated answer. No model ran and no machine was used. When the live view is connected, your question goes to an independently owned machine on the PodTorrent network and the reply streams back here as it is generated.";

export function simulatedSnapshot(now: number): Snapshot {
  const machine = (id: string, tokPerSec: number): NetNode => ({
    id,
    kind: "compute",
    state: "serving",
    model: SIM_MODEL,
    models: [{ id: SIM_MODEL, pricePerMTokOut: SIM_PRICE, slots: 2, freeSlots: 2 }],
    capacity: { tokPerSec },
    capacitySource: "declared",
    pricePerMTokOut: SIM_PRICE,
    label: `Simulated machine ${id.slice(-1).toUpperCase()}`,
    simulated: true,
  });
  return {
    t: now,
    nodes: [machine("sim_a", 30), machine("sim_b", 55), machine("sim_c", 20), machine("sim_d", 40), { id: SELF, kind: "consumer", state: "serving", simulated: true }],
    edges: [],
  };
}

/** One request, start to cost, as events. Returns the events and when the answer's words should appear. */
export function simulatedRequest(now: number, seq: number): { events: NetEvent[]; words: { t: number; text: string }[]; nodeId: string; endAt: number } {
  const nodeId = ["sim_b", "sim_d", "sim_a", "sim_c"][seq % 4]!;
  const id = `sim-${seq}-${now}`;
  const ttft = 900;
  const parts = SIM_ANSWER.split(/(?<=\s)/);
  const tokensOut = parts.length;
  const gap = 55;
  const first = now + 460 + ttft;
  const events: NetEvent[] = [
    { t: now, type: "request_start", requestId: id, consumerId: SELF, route: [nodeId], model: SIM_MODEL, tokensIn: 24 },
    { t: first, type: "first_token", requestId: id, ms: ttft },
  ];
  const words: { t: number; text: string }[] = [];
  parts.forEach((text, i) => {
    const t = first + i * gap;
    events.push({ t, type: "tokens", requestId: id, hop: 1, count: 1 });
    words.push({ t, text });
  });
  const endAt = first + tokensOut * gap + 80;
  const usd = (tokensOut * SIM_PRICE) / 1e6;
  events.push({ t: endAt, type: "request_end", requestId: id, tokensOut, usd, tokensIn: 24, status: 200, durationMs: endAt - now });
  events.push({ t: endAt, type: "payment", from: SELF, to: nodeId, usd, reason: "inference" });
  return { events, words, nodeId, endAt };
}
