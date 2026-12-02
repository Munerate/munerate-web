/**
 * Check that each quoted passage really appears in its source.
 *
 * For filings we fetched, the comparison is against the text we read. For
 * web sources, the page is fetched again here, by us, and searched. The
 * result is a flag for the reviewer ("yes", "no", "unchecked"); a miss is a
 * warning, not a removal, because pages are paywalled, re-flowed and edited.
 */
import "server-only";
import type { Citation, CompanyData } from "../types";
import { htmlToText, quoteFound } from "./text";

const MAX_BYTES = 3_000_000;

/** The links come from model output, so only public https hosts are fetched. */
function safeToFetch(raw: string): URL | null {
  try {
    const u = new URL(raw);
    if (u.protocol !== "https:" || u.username || u.password || u.port) return null;
    const h = u.hostname.toLowerCase();
    if (!h.includes(".") || /^[\d.]+$/.test(h) || h.includes(":")) return null;
    if (/(^|\.)(localhost|local|internal|lan|home|corp|test|invalid)$/.test(h)) return null;
    return u;
  } catch {
    return null;
  }
}

async function pageText(url: URL): Promise<string | null> {
  try {
    const res = await fetch(url, {
      headers: { Accept: "text/html,text/plain" },
      redirect: "follow",
      signal: AbortSignal.timeout(10_000),
      cache: "no-store",
    });
    if (!res.ok) return null;
    const type = res.headers.get("content-type") ?? "";
    if (!/text\/|html|xml/.test(type)) return null;
    const buf = await res.arrayBuffer();
    if (buf.byteLength > MAX_BYTES) return null;
    return htmlToText(new TextDecoder().decode(buf));
  } catch {
    return null;
  }
}

function everyCitation(data: CompanyData): Citation[] {
  return [
    ...[...data.summary, ...data.maturities, ...data.concentration, ...data.depreciation, ...data.ratingsView].flatMap(
      (s) => s.cites,
    ),
    ...data.debt.flatMap((d) => d.cites),
    ...data.ratings.flatMap((r) => r.cites),
    ...Object.values(data.metrics).flatMap((m) => m.cites),
  ];
}

/** Sets `verified` on every citation in place. `known` maps url → text we already hold. */
export async function verifyQuotes(data: CompanyData, known: Map<string, string>, maxFetches: number): Promise<void> {
  const texts = new Map<string, string | null>(known);
  let fetched = 0;
  for (const c of everyCitation(data)) {
    if (!texts.has(c.url)) {
      const u = safeToFetch(c.url);
      // sec.gov needs the identifying User-Agent, so anything there we did not already read stays unchecked.
      if (!u || u.hostname.endsWith("sec.gov") || fetched >= maxFetches) texts.set(c.url, null);
      else {
        fetched++;
        texts.set(c.url, await pageText(u));
      }
    }
    const text = texts.get(c.url);
    c.verified = text == null ? "unchecked" : quoteFound(c.quote, text) ? "yes" : "no";
  }
}
