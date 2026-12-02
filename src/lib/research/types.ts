/**
 * Compute Credit Watch — data model.
 *
 * The rule the whole model enforces: nothing is a bare assertion. Every
 * figure, instrument, rating and sentence carries at least one citation
 * (URL, the source's own date, and the passage that supports it).
 */

export interface Citation {
  url: string;
  /** Short label for the source, e.g. "Form 10-Q, Q3 2026". */
  title: string;
  /** The source's own publication date, ISO (YYYY-MM-DD). */
  date: string;
  /** The passage in the source that supports the claim, verbatim. */
  quote: string;
  /** Set by the pipeline: did we find the quote in the fetched source? */
  verified?: "yes" | "no" | "unchecked";
}

/** One sentence of commentary. Never more than a sentence or two. */
export interface Statement {
  text: string;
  cites: Citation[];
}

export interface Metric {
  /** Null means "not disclosed in the sources read" — never a guess. */
  value: number | null;
  cites: Citation[];
}

export const DEBT_TYPES = [
  "secured_term_loan",
  "delayed_draw_term_loan",
  "revolving_credit_facility",
  "senior_notes",
  "convertible_notes",
  "asset_backed",
  "finance_lease",
  "vendor_financing",
  "commercial_paper",
  "other",
] as const;

export interface DebtInstrument {
  name: string;
  type: (typeof DEBT_TYPES)[number];
  /** Outstanding principal, USD millions. */
  principalUsdM: number | null;
  /** As stated, e.g. "SOFR + 4.00%" or "9.25% fixed". */
  rate: string | null;
  /** ISO date or year of final maturity. */
  maturity: string | null;
  secured: boolean | null;
  floating: boolean | null;
  notes: string;
  cites: Citation[];
}

export interface PublishedRating {
  agency: string;
  rating: string;
  outlook: string | null;
  /** What is rated: issuer, or a named instrument. */
  subject: string;
  /** Date of the rating action, ISO. */
  date: string;
  cites: Citation[];
}

/** The inputs the score reads. All USD millions unless named otherwise. */
export const METRIC_KEYS = [
  "totalDebtUsdM",
  "cashUsdM",
  "ebitdaTtmUsdM",
  "interestExpenseTtmUsdM",
  "operatingCashFlowTtmUsdM",
  "capexTtmUsdM",
  "debtDueWithin24mUsdM",
  "contractedBacklogUsdM",
  "topCustomerRevenuePct",
  "serverUsefulLifeYears",
] as const;

export type MetricKey = (typeof METRIC_KEYS)[number];

export interface CompanyData {
  /** Balance-sheet date the figures refer to, ISO. */
  asOf: string;
  summary: Statement[];
  debt: DebtInstrument[];
  maturities: Statement[];
  concentration: Statement[];
  depreciation: Statement[];
  /** Where our reading differs from how published ratings treat the issuer. */
  ratingsView: Statement[];
  ratings: PublishedRating[];
  metrics: Record<MetricKey, Metric>;
}

export interface SubScore {
  key: string;
  label: string;
  weight: number;
  /** The computed ratio or input, or null when an input is missing. */
  input: number | null;
  inputLabel: string;
  /** 0–100, or null when not computable. */
  score: number | null;
}

export interface ScoreResult {
  methodVersion: string;
  /** 0–100, or null when too few inputs are disclosed. */
  score: number | null;
  /** Share of the method's weight that could be computed, 0–1. */
  coverage: number;
  parts: SubScore[];
}

export interface ValidationIssue {
  level: "error" | "warning";
  where: string;
  message: string;
}

export interface SourceItem {
  kind: "filing" | "web";
  url: string;
  title: string;
  date: string;
  /** For filings we could not read in full: how much was read. */
  note?: string;
}

export interface Draft {
  slug: string;
  runId: string;
  status: "pending" | "approved" | "rejected";
  createdAt: number;
  decidedAt?: number;
  data: CompanyData;
  score: ScoreResult;
  issues: ValidationIssue[];
  sources: SourceItem[];
  /** Human-readable changes against the page published at draft time. */
  diff: string[];
  /** Why the pipeline ran: new filings, or a scheduled news sweep. */
  trigger: string;
}

export interface PublishedPage {
  slug: string;
  data: CompanyData;
  score: ScoreResult;
  /** ms; shown as "last updated". */
  approvedAt: number;
  draftId: string;
  /** The changes this approval introduced; feeds the next issue. */
  changes: string[];
}

export interface IssueItem {
  slug: string;
  name: string;
  changes: string[];
}

export interface Issue {
  n: number;
  subject: string;
  intro: string;
  items: IssueItem[];
  status: "draft" | "sending" | "sent";
  createdAt: number;
  sentAt?: number;
  /** Subscriber ids already sent to, so a send can resume safely. */
  sentTo: string[];
}

export interface RunRecord {
  runId: string;
  startedAt: number;
  finishedAt?: number;
  trigger: "cron" | "manual";
  companies: Array<{
    slug: string;
    outcome: "skipped" | "drafted" | "failed" | "deferred";
    detail: string;
  }>;
  usage: { inputTokens: number; outputTokens: number; requests: number };
}

export interface CompanyState {
  /** EDGAR accession numbers already processed. */
  seen: string[];
  lastNewsSweepAt: number;
  cik?: string;
}

export interface Correction {
  page: string;
  detail: string;
  source: string;
  /** Optional, only if the reporter wants a reply. */
  email: string;
  at: number;
  emailed: boolean;
}
