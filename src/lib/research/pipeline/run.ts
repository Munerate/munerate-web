/**
 * One pipeline run.
 *
 *   for each covered company:
 *     look for new filings on EDGAR (free)            → nothing new? skip
 *     gather   (Claude + web search)                  ┐ at most
 *     extract  (Claude, closed book, strict JSON)     │ RESEARCH_MAX_COMPANIES
 *     verify quotes, validate, score in code, diff    ┘ per run
 *     store a draft in the review queue
 *
 * It never publishes and never sends. Approval is a separate, signed-in,
 * human action (src/lib/admin/actions.ts).
 *
 * Idempotent and resumable: a run holds a lock; filings are marked seen only
 * once a draft built from them is stored; companies that did not fit this
 * run's budget are picked up by the next one.
 */
import "server-only";
import { randomId } from "@/lib/security";
import { storeAvailable } from "@/lib/store";
import {
  draftId,
  getPage,
  getState,
  listDrafts,
  putDraft,
  putRun,
  putState,
  releaseLock,
  takeLock,
} from "../data";
import { diffCompany } from "../diff";
import { scoreCompany } from "../score";
import type { Draft, RunRecord, SourceItem } from "../types";
import { normalise, validate } from "../validate";
import { WATCHLIST, type Company } from "../watchlist";
import { claudeConfigured, type Usage } from "./claude";
import { edgarConfigured, filingText, recentFilings, resolveCik, selectFilings } from "./edgar";
import { extract, gather, type FilingInput } from "./extract";
import { verifyQuotes } from "./quotes";

const int = (name: string, fallback: number) => {
  const n = Number(process.env[name]);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : fallback;
};

/** Cost and time bounds, all overridable from the environment. */
export const limits = () => ({
  maxCompanies: int("RESEARCH_MAX_COMPANIES", 2),
  maxSearches: int("RESEARCH_MAX_SEARCHES", 6),
  timeBudgetMs: int("RESEARCH_TIME_BUDGET_S", 270) * 1000,
  newsSweepMs: int("RESEARCH_NEWS_INTERVAL_DAYS", 14) * 86_400_000,
  filingChars: int("RESEARCH_FILING_CHARS", 90_000),
});

/** Leave this much of the budget for a company, or defer it to the next run. */
const PER_COMPANY_MS = 150_000;

export interface RunOptions {
  trigger: "cron" | "manual";
  /** Limit the run to one company (the admin's "Run now" for a single name). */
  only?: string;
}

export function pipelineReadiness(): string | null {
  if (!storeAvailable()) return "No database configured (DATABASE_URL).";
  if (!claudeConfigured()) return "ANTHROPIC_API_KEY is not set.";
  if (!edgarConfigured()) return "SEC_USER_AGENT is not set (EDGAR requires an identifying User-Agent).";
  return null;
}

export async function runPipeline(opts: RunOptions): Promise<RunRecord> {
  const runId = `${new Date().toISOString().slice(0, 10).replace(/-/g, "")}-${randomId(4)}`;
  const run: RunRecord = {
    runId,
    startedAt: Date.now(),
    trigger: opts.trigger,
    companies: [],
    usage: { inputTokens: 0, outputTokens: 0, requests: 0 },
  };

  const notReady = pipelineReadiness();
  if (notReady) {
    run.companies.push({ slug: "*", outcome: "failed", detail: notReady });
    run.finishedAt = Date.now();
    if (storeAvailable()) await putRun(run).catch(() => undefined);
    return run;
  }
  if (!(await takeLock(runId))) {
    run.companies.push({ slug: "*", outcome: "skipped", detail: "Another run is in progress." });
    run.finishedAt = Date.now();
    return run;
  }

  const lim = limits();
  const deadline = run.startedAt + lim.timeBudgetMs;
  let drafted = 0;

  try {
    const companies = WATCHLIST.filter((c) => !opts.only || c.slug === opts.only);
    for (const company of companies) {
      try {
        const out = await runCompany(company, {
          runId,
          usage: run.usage,
          deadline,
          canSpend: drafted < lim.maxCompanies && deadline - Date.now() > PER_COMPANY_MS,
          force: !!opts.only,
        });
        if (out.outcome === "drafted") drafted++;
        run.companies.push({ slug: company.slug, ...out });
      } catch (e) {
        console.error(`[research] ${company.slug} failed:`, e);
        run.companies.push({ slug: company.slug, outcome: "failed", detail: String(e).slice(0, 300) });
      }
      await putRun(run); // progress survives a timeout
    }
  } finally {
    run.finishedAt = Date.now();
    await putRun(run).catch(() => undefined);
    await releaseLock().catch(() => undefined);
  }
  return run;
}

interface Ctx {
  runId: string;
  usage: Usage;
  deadline: number;
  /** False once this run's company or time budget is used up. */
  canSpend: boolean;
  force: boolean;
}

type Outcome = { outcome: RunRecord["companies"][number]["outcome"]; detail: string };

async function runCompany(company: Company, ctx: Ctx): Promise<Outcome> {
  const lim = limits();
  const state = await getState(company.slug);

  const cik = state.cik ?? (await resolveCik(company.ticker));
  if (!cik) return { outcome: "failed", detail: `Ticker ${company.ticker} not found in the SEC ticker file.` };

  const all = await recentFilings(cik);
  const fresh = selectFilings(all, new Set(state.seen));
  const sweepDue = Date.now() - state.lastNewsSweepAt > lim.newsSweepMs;

  if (!fresh.length && !sweepDue && !ctx.force) {
    if (!state.cik) await putState(company.slug, { ...state, cik });
    return { outcome: "skipped", detail: "No new filings; news sweep not due." };
  }
  const trigger = fresh.length
    ? `New filings: ${fresh.map((f) => `${f.form} ${f.date}`).join(", ")}`
    : ctx.force
      ? "Run by hand"
      : "Scheduled news sweep";
  if (!ctx.canSpend) return { outcome: "deferred", detail: `${trigger}. Deferred to the next run (budget).` };

  // Read the filings ourselves; the model only ever sees this text.
  const inputs: FilingInput[] = [];
  const sources: SourceItem[] = [];
  const known = new Map<string, string>();
  for (const f of fresh) {
    const ex = await filingText(f, lim.filingChars);
    inputs.push({ form: f.form, date: f.date, url: f.url, title: f.title, text: ex.text, excerpted: ex.excerpted });
    known.set(f.url, ex.text);
    sources.push({
      kind: "filing",
      url: f.url,
      title: f.title,
      date: f.date,
      note: ex.excerpted
        ? `Excerpted: ${ex.text.length.toLocaleString("en")} of ${ex.fullLength.toLocaleString("en")} characters read`
        : undefined,
    });
  }

  const published = await getPage(company.slug);
  const notes = await gather(company, inputs, lim.maxSearches, ctx.usage, ctx.deadline);
  const raw = await extract(company, inputs, notes, published, ctx.usage, ctx.deadline);

  const data = normalise(raw);
  await verifyQuotes(data, known, 20);
  const checked = validate(data);

  const markSeen = () =>
    putState(company.slug, {
      cik,
      seen: [...new Set([...state.seen, ...all.map((f) => f.accession)])].slice(-600),
      lastNewsSweepAt: Date.now(),
    });

  if (!checked.usable) {
    await markSeen(); // do not loop on the same material
    const why = checked.issues.filter((i) => i.level === "error").slice(0, 3).map((i) => i.message).join(" ");
    return { outcome: "failed", detail: `Nothing sound survived validation. ${why}`.slice(0, 300) };
  }

  const score = scoreCompany(checked.data); // in code, from the validated inputs only
  for (const s of webSources(checked.data, known)) sources.push(s);

  const draft: Draft = {
    slug: company.slug,
    runId: ctx.runId,
    status: "pending",
    createdAt: Date.now(),
    data: checked.data,
    score,
    issues: checked.issues,
    sources,
    diff: diffCompany(published, { data: checked.data, score }),
    trigger,
  };

  // A newer draft replaces an older undecided one for the same company.
  for (const old of await listDrafts()) {
    if (old.slug === company.slug && old.status === "pending" && old.id !== draftId(draft)) {
      const { id: _id, ...rest } = old;
      void _id;
      await putDraft({ ...rest, status: "rejected", decidedAt: Date.now() });
    }
  }
  await putDraft(draft);
  await markSeen();
  return { outcome: "drafted", detail: `${trigger}. Draft queued for review.` };
}

function webSources(data: ReturnType<typeof normalise>, known: Map<string, string>): SourceItem[] {
  const seen = new Set(known.keys());
  const out: SourceItem[] = [];
  const all = [
    ...[...data.summary, ...data.maturities, ...data.concentration, ...data.depreciation, ...data.ratingsView].flatMap(
      (s) => s.cites,
    ),
    ...data.debt.flatMap((d) => d.cites),
    ...data.ratings.flatMap((r) => r.cites),
    ...Object.values(data.metrics).flatMap((m) => m.cites),
  ];
  for (const c of all) {
    if (seen.has(c.url)) continue;
    seen.add(c.url);
    out.push({ kind: "web", url: c.url, title: c.title, date: c.date });
  }
  return out;
}
