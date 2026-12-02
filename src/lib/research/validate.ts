/**
 * Validators that stand between the model's draft and the review queue.
 *
 * Pure functions, no I/O. Two jobs:
 *   1. normalise(): coerce untrusted JSON into CompanyData, or say why not.
 *   2. validate(): strip every claim that breaks a rule and report it.
 *
 * The rules, from the research brief: every claim cited (link, date,
 * supporting quote); no statement about a named individual; no
 * recommendation or return language; public, credible sources only.
 * Stripping is deliberate: a draft reaches the reviewer smaller, never
 * with an unsupported claim left in for them to miss.
 */
import {
  DEBT_TYPES,
  METRIC_KEYS,
  type Citation,
  type CompanyData,
  type DebtInstrument,
  type Metric,
  type PublishedRating,
  type Statement,
  type ValidationIssue,
} from "./types";

// ------------------------------------------------------------ patterns

/** Recommendation, target and return language. Opinion on methods is fine; this is not. */
const ADVICE: ReadonlyArray<[RegExp, string]> = [
  [/\b(strong\s+)?(buy|sell|hold)\s+(rating|recommendation|call)s?\b/i, "recommendation language"],
  [/\b(we|i)\s+(would\s+)?(recommend|advise|suggest)\b/i, "recommendation language"],
  [/\binvestors?\s+(should|ought to|must|would be wise to)\b/i, "recommendation language"],
  [/\b(should|time to|reason to)\s+(buy|sell|short|avoid|own|hold)\b/i, "recommendation language"],
  [/\b(buy|sell),?\s+(sell\s+)?or\s+hold\b/i, "recommendation language"],
  [/\b(overweight|underweight|outperform|underperform|market[- ]perform)\b/i, "analyst rating language"],
  [/\bprice\s+targets?\b|\btarget\s+price\b|\bfair\s+value\s+of\b/i, "price target language"],
  [/\b(expected|projected|potential|attractive|guaranteed)\s+(returns?|yields?|upside|gains?)\b/i, "return language"],
  [/\b(upside|downside)\s+(of|potential|to)\b/i, "return language"],
  [/\bwill\s+(default|go bankrupt|fail|collapse)\b/i, "prediction stated as fact"],
  [/\b(fraud|fraudulent|scam|ponzi|cooking the books|lying|lied|criminal)\b/i, "allegation not suited to this report"],
];

/** A named person: an honorific or title next to a capitalised name, or "Name Surname said". */
const PERSON: ReadonlyArray<RegExp> = [
  /\b(Mr|Mrs|Ms|Dr|Sir)\.?\s+[A-Z][a-z]+/,
  /\b(CEO|CFO|COO|CTO|chief\s+\w+\s+officer|chair(man|woman|person)?|founder|co-founder|president|analyst|director)\s+[A-Z][a-z]+\s+[A-Z][a-z]+/,
  /\b[A-Z][a-z]+\s+[A-Z][a-z]+,\s+(the\s+)?(company'?s\s+)?(CEO|CFO|COO|CTO|chief|chair|founder|co-founder|president|analyst)/,
  /\b[A-Z][a-z]+\s+[A-Z][a-z]+\s+(said|says|told|stated|claimed|argued|warned|admitted|wrote)\b/,
];

/** Not credible sources for a report like this, whatever they say. */
const BLOCKED_HOSTS = [
  "reddit.com",
  "x.com",
  "twitter.com",
  "facebook.com",
  "tiktok.com",
  "youtube.com",
  "stocktwits.com",
  "seekingalpha.com",
  "wikipedia.org",
  "medium.com",
  "substack.com",
  "quora.com",
  "discord.com",
  "t.me",
];

/** Sources we expect: regulators, the wire services, the rating agencies, the financial press. */
const KNOWN_HOSTS = [
  "sec.gov",
  "reuters.com",
  "bloomberg.com",
  "ft.com",
  "wsj.com",
  "apnews.com",
  "cnbc.com",
  "spglobal.com",
  "moodys.com",
  "fitchratings.com",
  "dbrs.morningstar.com",
  "kbra.com",
  "businesswire.com",
  "prnewswire.com",
  "globenewswire.com",
  "theinformation.com",
  "barrons.com",
  "nytimes.com",
  "economist.com",
  "datacenterdynamics.com",
];

const hostMatches = (host: string, list: readonly string[]) =>
  list.some((h) => host === h || host.endsWith(`.${h}`));

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

// ----------------------------------------------------------- normalise

const str = (v: unknown, max = 600) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const numOrNull = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : null);
const boolOrNull = (v: unknown) => (typeof v === "boolean" ? v : null);
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const obj = (v: unknown): Record<string, unknown> =>
  v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {};

function cite(v: unknown): Citation {
  const o = obj(v);
  return { url: str(o.url, 2000), title: str(o.title, 200), date: str(o.date, 10), quote: str(o.quote, 1200) };
}

const cites = (v: unknown) => arr(v).map(cite);
const statement = (v: unknown): Statement => ({ text: str(obj(v).text, 700), cites: cites(obj(v).cites) });
const statements = (v: unknown) => arr(v).map(statement);

/** Coerce untrusted JSON (model output, or an admin edit) into the model. */
export function normalise(input: unknown): CompanyData {
  const o = obj(input);
  const m = obj(o.metrics);
  const metrics = Object.fromEntries(
    METRIC_KEYS.map((k) => {
      const e = obj(m[k]);
      return [k, { value: numOrNull(e.value), cites: cites(e.cites) } satisfies Metric];
    }),
  ) as CompanyData["metrics"];

  return {
    asOf: str(o.asOf, 10),
    summary: statements(o.summary),
    maturities: statements(o.maturities),
    concentration: statements(o.concentration),
    depreciation: statements(o.depreciation),
    ratingsView: statements(o.ratingsView),
    debt: arr(o.debt).map((v): DebtInstrument => {
      const d = obj(v);
      const type = str(d.type, 40) as DebtInstrument["type"];
      return {
        name: str(d.name, 200),
        type: (DEBT_TYPES as readonly string[]).includes(type) ? type : "other",
        principalUsdM: numOrNull(d.principalUsdM),
        rate: str(d.rate, 120) || null,
        maturity: str(d.maturity, 10) || null,
        secured: boolOrNull(d.secured),
        floating: boolOrNull(d.floating),
        notes: str(d.notes, 400),
        cites: cites(d.cites),
      };
    }),
    ratings: arr(o.ratings).map((v): PublishedRating => {
      const r = obj(v);
      return {
        agency: str(r.agency, 80),
        rating: str(r.rating, 30),
        outlook: str(r.outlook, 40) || null,
        subject: str(r.subject, 200),
        date: str(r.date, 10),
        cites: cites(r.cites),
      };
    }),
    metrics,
  };
}

// ------------------------------------------------------------ validate

export function citationProblem(c: Citation, today = new Date()): string | null {
  let url: URL;
  try {
    url = new URL(c.url);
  } catch {
    return "citation has no valid link";
  }
  if (url.protocol !== "https:") return "citation link is not https";
  const host = url.hostname.replace(/^www\./, "");
  if (hostMatches(host, BLOCKED_HOSTS)) return `source not accepted (${host})`;
  if (!ISO_DATE.test(c.date) || Number.isNaN(Date.parse(c.date))) return "citation has no source date";
  const t = Date.parse(c.date);
  if (t > today.getTime() + 86_400_000) return "citation is dated in the future";
  if (t < Date.parse("2015-01-01")) return "citation is implausibly old";
  if (c.quote.replace(/\s+/g, " ").length < 12) return "citation has no supporting quote";
  return null;
}

export function textProblem(text: string): string | null {
  for (const [re, why] of ADVICE) if (re.test(text)) return why;
  for (const re of PERSON) if (re.test(text)) return "names or characterises an individual";
  return null;
}

export interface Validated {
  data: CompanyData;
  issues: ValidationIssue[];
  /** False when nothing usable survived: the draft is not queued. */
  usable: boolean;
}

export function validate(input: CompanyData, today = new Date()): Validated {
  const issues: ValidationIssue[] = [];
  const err = (where: string, message: string) => issues.push({ level: "error", where, message });
  const warn = (where: string, message: string) => issues.push({ level: "warning", where, message });

  /** Keep only sound citations; report the rest. */
  const sound = (where: string, list: Citation[]): Citation[] =>
    list.filter((c) => {
      const p = citationProblem(c, today);
      if (p) {
        err(where, `Dropped a citation: ${p}.`);
        return false;
      }
      const host = new URL(c.url).hostname.replace(/^www\./, "");
      if (!hostMatches(host, KNOWN_HOSTS))
        warn(where, `Source outside the usual list (${host}): check it is the company's own site or a credible outlet.`);
      if (c.verified === "no") warn(where, `Quote not found in the fetched source (${host}): check by hand.`);
      return true;
    });

  const keepStatements = (where: string, list: Statement[]): Statement[] =>
    list.flatMap((s, i) => {
      const at = `${where}[${i + 1}]`;
      if (!s.text) return [];
      const p = textProblem(s.text);
      if (p) {
        err(at, `Removed a sentence: ${p}. “${s.text.slice(0, 120)}”`);
        return [];
      }
      const ok = sound(at, s.cites);
      if (!ok.length) {
        err(at, `Removed an uncited sentence. “${s.text.slice(0, 120)}”`);
        return [];
      }
      return [{ text: s.text, cites: ok }];
    });

  const data: CompanyData = {
    asOf: ISO_DATE.test(input.asOf) ? input.asOf : "",
    summary: keepStatements("summary", input.summary),
    maturities: keepStatements("maturities", input.maturities),
    concentration: keepStatements("concentration", input.concentration),
    depreciation: keepStatements("depreciation", input.depreciation),
    ratingsView: keepStatements("ratingsView", input.ratingsView),
    debt: input.debt.flatMap((d, i) => {
      const at = `debt[${i + 1}]`;
      if (!d.name) return [];
      const p = textProblem(`${d.name} ${d.notes}`);
      if (p) {
        err(at, `Removed an instrument: ${p}.`);
        return [];
      }
      const ok = sound(at, d.cites);
      if (!ok.length) {
        err(at, `Removed an uncited instrument: ${d.name}.`);
        return [];
      }
      if (d.principalUsdM != null && d.principalUsdM < 0) {
        err(at, `Removed an instrument with a negative principal: ${d.name}.`);
        return [];
      }
      return [{ ...d, cites: ok }];
    }),
    ratings: input.ratings.flatMap((r, i) => {
      const at = `ratings[${i + 1}]`;
      if (!r.agency || !r.rating) return [];
      const ok = sound(at, r.cites);
      if (!ok.length || !ISO_DATE.test(r.date)) {
        err(at, `Removed an uncited or undated rating: ${r.agency} ${r.rating}.`);
        return [];
      }
      return [{ ...r, cites: ok }];
    }),
    metrics: Object.fromEntries(
      METRIC_KEYS.map((k) => {
        const m = input.metrics[k];
        if (m.value == null) return [k, { value: null, cites: [] }];
        const ok = sound(`metrics.${k}`, m.cites);
        if (!ok.length) {
          err(`metrics.${k}`, "Figure removed: no sound citation.");
          return [k, { value: null, cites: [] }];
        }
        return [k, { value: m.value, cites: ok }];
      }),
    ) as CompanyData["metrics"],
  };

  if (!data.asOf) err("asOf", "No balance-sheet date.");
  const pct = data.metrics.topCustomerRevenuePct.value;
  if (pct != null && (pct < 0 || pct > 100)) {
    err("metrics.topCustomerRevenuePct", "Figure removed: not a percentage.");
    data.metrics.topCustomerRevenuePct = { value: null, cites: [] };
  }
  const life = data.metrics.serverUsefulLifeYears.value;
  if (life != null && (life <= 0 || life > 30)) {
    err("metrics.serverUsefulLifeYears", "Figure removed: implausible useful life.");
    data.metrics.serverUsefulLifeYears = { value: null, cites: [] };
  }

  const figures = METRIC_KEYS.filter((k) => data.metrics[k].value != null).length;
  const usable = !!data.asOf && (figures > 0 || data.debt.length > 0) && data.summary.length > 0;
  return { data, issues, usable };
}
