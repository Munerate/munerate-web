import { feedResponse } from "@/lib/agent/upstream";

/**
 * GET /api/network/feed — the live view's data. A server-side read of the
 * PodTorrent gateway's feed for this website's key: machines under opaque
 * ids, this website's requests in flight, and a token count per machine for
 * everyone else. Counts, timings and money only.
 *
 * Shared between visitors: an in-memory memo per instance and a one-second
 * CDN cache, so the gateway sees about one call a second however many people
 * are watching. When it cannot be had it says so ({ connected: false }) and
 * the page shows "not connected" rather than anything made up.
 */
export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET() {
  const body = await feedResponse();
  return Response.json(body, {
    headers: {
      "Cache-Control": body.connected ? "public, max-age=0, s-maxage=1, stale-while-revalidate=2" : "public, max-age=0, s-maxage=10",
    },
  });
}
