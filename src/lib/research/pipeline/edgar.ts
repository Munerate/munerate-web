/**
 * SEC EDGAR, read through its public JSON and archive endpoints.
 *
 * EDGAR requires every automated client to identify itself with a
 * User-Agent that includes contact details. That string comes from
 * SEC_USER_AGENT and nowhere else: no contact detail lives in code. Without
 * it, the pipeline does not call EDGAR at all.
 */
import "server-only";
import { excerpt, htmlToText, type Excerpt } from "./text";

export class EdgarNotConfigured extends Error {
  constructor() {
    super("SEC_USER_AGENT is not set; EDGAR requires an identifying User-Agent.");
    this.name = "EdgarNotConfigured";
  }
}

function ua(): string {
  const v = process.env.SEC_USER_AGENT?.trim();
  if (!v) throw new EdgarNotConfigured();
  return v;
}

export const edgarConfigured = () => !!process.env.SEC_USER_AGENT?.trim();

async function get(url: string): Promise<Response> {
  const res = await fetch(url, {
    headers: { "User-Agent": ua(), "Accept-Encoding": "gzip, deflate" },
    signal: AbortSignal.timeout(30_000),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`EDGAR ${res.status} for ${url}`);
  return res;
}

let tickers: Map<string, string> | null = null;

/** Ticker → 10-digit CIK, from the SEC's own mapping file. */
export async function resolveCik(ticker: string): Promise<string | null> {
  if (!tickers) {
    const raw = (await (await get("https://www.sec.gov/files/company_tickers.json")).json()) as Record<
      string,
      { cik_str: number; ticker: string }
    >;
    tickers = new Map(Object.values(raw).map((r) => [r.ticker.toUpperCase(), String(r.cik_str).padStart(10, "0")]));
  }
  return tickers.get(ticker.toUpperCase()) ?? null;
}

export interface Filing {
  accession: string;
  form: string;
  /** ISO date the filing was made. */
  date: string;
  url: string;
  title: string;
}

/** Periodic reports and current reports: where debt, maturities and assumptions are disclosed. */
const ANNUAL = new Set(["10-K", "20-F", "40-F"]);
const INTERIM = new Set(["10-Q"]);
const CURRENT = new Set(["8-K", "6-K"]);
export const isAnnual = (f: Filing) => ANNUAL.has(f.form);
export const isInterim = (f: Filing) => INTERIM.has(f.form);

export async function recentFilings(cik: string): Promise<Filing[]> {
  const data = (await (await get(`https://data.sec.gov/submissions/CIK${cik}.json`)).json()) as {
    filings?: {
      recent?: {
        accessionNumber: string[];
        form: string[];
        filingDate: string[];
        primaryDocument: string[];
        primaryDocDescription: string[];
      };
    };
  };
  const r = data.filings?.recent;
  if (!r) return [];
  const bare = String(Number(cik));
  const out: Filing[] = [];
  for (let i = 0; i < r.accessionNumber.length; i++) {
    const form = r.form[i] ?? "";
    if (!ANNUAL.has(form) && !INTERIM.has(form) && !CURRENT.has(form)) continue;
    const accession = r.accessionNumber[i]!;
    const doc = r.primaryDocument[i];
    if (!doc) continue;
    out.push({
      accession,
      form,
      date: r.filingDate[i] ?? "",
      url: `https://www.sec.gov/Archives/edgar/data/${bare}/${accession.replace(/-/g, "")}/${doc}`,
      title: `Form ${form}, filed ${r.filingDate[i] ?? ""}${r.primaryDocDescription[i] ? ` (${r.primaryDocDescription[i]})` : ""}`,
    });
  }
  return out; // newest first, as EDGAR returns them
}

/**
 * Which filings to read this run: every unseen one, bounded. On a first run
 * that is the latest annual report, the latest interim report and the most
 * recent current reports.
 */
export function selectFilings(all: Filing[], seen: ReadonlySet<string>, maxCurrent = 4): Filing[] {
  const fresh = all.filter((f) => !seen.has(f.accession));
  const annual = fresh.find(isAnnual);
  const interim = fresh.find(isInterim);
  const current = fresh.filter((f) => CURRENT.has(f.form)).slice(0, maxCurrent);
  return [annual, interim, ...current].filter((f): f is Filing => !!f);
}

export async function filingText(f: Filing, cap: number): Promise<Excerpt> {
  const html = await (await get(f.url)).text();
  return excerpt(htmlToText(html), cap);
}
