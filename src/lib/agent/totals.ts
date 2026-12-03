/**
 * Running totals of every question answered through this website: requests,
 * tokens and metered US dollars. Kept in the site's own store, incremented
 * once per finished call by /api/agent, and sent to the live view with the
 * feed so its tiles continue from where the last visitor left them.
 *
 * AGENT_TOTALS_SEED (optional JSON: {"requests":n,"tokensOut":n,"usd":n})
 * carries calls made before counting began; it is added to what is stored.
 */
import "server-only";
import type { NetworkTotals } from "@/lib/flow/types";
import { COLLECTIONS, store } from "@/lib/store";

const ID = "agent";
const MEMO_MS = 4000;

function seed(): NetworkTotals {
  try {
    const v = JSON.parse(process.env.AGENT_TOTALS_SEED || "{}") as Partial<NetworkTotals>;
    const n = (x: unknown) => (typeof x === "number" && Number.isFinite(x) && x > 0 ? x : 0);
    return { requests: n(v.requests), tokensOut: n(v.tokensOut), usd: n(v.usd) };
  } catch {
    return { requests: 0, tokensOut: 0, usd: 0 };
  }
}

/** Count one finished call. Never throws: a counter must not fail an answer. */
export async function recordCall(call: { tokensOut: number | null; usd: number | null }): Promise<void> {
  try {
    await store.add(COLLECTIONS.counters, ID, {
      requests: 1,
      tokensOut: Math.max(0, call.tokensOut ?? 0),
      usd: Math.max(0, call.usd ?? 0),
    });
    memo = null;
  } catch (e) {
    console.error("[agent] could not record totals:", e instanceof Error ? e.message : e);
  }
}

let memo: { at: number; value: Promise<NetworkTotals | null> } | null = null;

/** The totals, or null when the store is unavailable (the tiles then count this visit only). */
export function readTotals(): Promise<NetworkTotals | null> {
  const now = Date.now();
  if (memo && now - memo.at < MEMO_MS) return memo.value;
  const value = (async () => {
    try {
      const doc = await store.get<Partial<NetworkTotals>>(COLLECTIONS.counters, ID);
      const base = seed();
      return {
        requests: base.requests + (Number(doc?.data.requests) || 0),
        tokensOut: base.tokensOut + (Number(doc?.data.tokensOut) || 0),
        usd: base.usd + (Number(doc?.data.usd) || 0),
      };
    } catch {
      return null;
    }
  })();
  memo = { at: now, value };
  return value;
}
