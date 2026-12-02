/** Text helpers for the pipeline. Pure: no I/O. */

export function htmlToText(html: string): string {
  return html
    .replace(/<(script|style|head|noscript)[\s\S]*?<\/\1>/gi, " ")
    .replace(/<\/(p|div|tr|li|h[1-6]|table|br)>/gi, "\n")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;|&#160;|&#xa0;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;|&#8220;|&#8221;|&ldquo;|&rdquo;/gi, '"')
    .replace(/&#39;|&#8217;|&rsquo;|&apos;/gi, "'")
    .replace(/&#8212;|&mdash;/gi, "—")
    .replace(/&#8211;|&ndash;/gi, "–")
    .replace(/&#\d+;|&[a-z]+;/gi, " ")
    .replace(/[ \t\r\f\v]+/g, " ")
    .replace(/\n\s*\n+/g, "\n")
    .trim();
}

/** For comparing a quote with a source: case, spacing and quote marks ignored. */
export const squash = (s: string) =>
  s
    .toLowerCase()
    .replace(/[‘’“”"'`]/g, "")
    .replace(/[–—-]/g, "-")
    .replace(/[^a-z0-9$%.,\-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

export function quoteFound(quote: string, sourceText: string): boolean {
  const q = squash(quote);
  if (q.length < 12) return false;
  const src = squash(sourceText);
  if (src.includes(q)) return true;
  // Models sometimes join two passages with an ellipsis: accept if each part is present.
  const parts = quote.split(/\s*(?:\.\.\.|…|\[\.\.\.\])\s*/).map(squash).filter((p) => p.length >= 12);
  return parts.length > 1 && parts.every((p) => src.includes(p));
}

const KEYWORDS =
  /\b(notes? payable|senior notes|convertible|term loan|credit (facility|agreement)|revolving|delayed draw|indebtedness|long-term debt|maturit(y|ies)|interest expense|useful li(fe|ves)|depreciation|remaining performance obligations?|backlog|customers? (accounted|represented)|concentration|capital expenditures?|purchases? of property|cash and cash equivalents|net cash provided by operating|finance leases?|vendor financing|covenants?)\b/gi;

export interface Excerpt {
  text: string;
  /** Characters in the full document, so the reviewer knows how much was read. */
  fullLength: number;
  excerpted: boolean;
}

/**
 * Filings run to hundreds of thousands of characters. When one is over the
 * cap, keep windows around the passages that bear on debt, maturities,
 * concentration, depreciation and cash flow, in document order. The draft
 * records that an excerpt was used; nothing is cut silently.
 */
export function excerpt(text: string, cap: number, window = 1400): Excerpt {
  if (text.length <= cap) return { text, fullLength: text.length, excerpted: false };
  const spans: Array<[number, number]> = [];
  for (const m of text.matchAll(KEYWORDS)) {
    const a = Math.max(0, m.index - window / 2);
    const b = Math.min(text.length, m.index + window / 2);
    const last = spans[spans.length - 1];
    if (last && a <= last[1]) last[1] = Math.max(last[1], b);
    else spans.push([a, b]);
  }
  let out = "";
  for (const [a, b] of spans) {
    const piece = text.slice(a, b);
    if (out.length + piece.length + 8 > cap) break;
    out += (out ? "\n[…]\n" : "") + piece;
  }
  if (!out) out = text.slice(0, cap);
  return { text: out, fullLength: text.length, excerpted: true };
}
