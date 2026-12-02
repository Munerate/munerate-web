import { timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { runPipeline } from "@/lib/research/pipeline/run";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

/**
 * Scheduled research run (vercel.json). Vercel sends
 * `Authorization: Bearer $CRON_SECRET`; without the secret set, or without a
 * match, nothing runs. The run only ever writes drafts to the review queue.
 */
export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  const got = Buffer.from(req.headers.get("authorization") ?? "");
  const want = Buffer.from(`Bearer ${secret ?? ""}`);
  if (!secret || got.length !== want.length || !timingSafeEqual(got, want))
    return NextResponse.json({ error: "unauthorised" }, { status: 401 });

  const run = await runPipeline({ trigger: "cron" });
  return NextResponse.json({
    runId: run.runId,
    companies: run.companies.map((c) => ({ slug: c.slug, outcome: c.outcome })),
    usage: run.usage,
  });
}
