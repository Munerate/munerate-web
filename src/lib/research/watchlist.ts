/**
 * Coverage list. Listing a company here says one thing only: that it is a
 * listed company whose public filings we read. Nothing else is stated about
 * any company until a page has been reviewed and approved.
 *
 * CIKs are not hard-coded: the pipeline resolves each ticker against the
 * SEC's own ticker file at run time and caches the result.
 *
 * Awaiting confirmation — see TODO `research-watchlist`.
 */

export interface Company {
  slug: string;
  name: string;
  ticker: string;
  group: "Hyperscaler" | "Neocloud";
}

export const WATCHLIST: readonly Company[] = [
  { slug: "microsoft", name: "Microsoft", ticker: "MSFT", group: "Hyperscaler" },
  { slug: "alphabet", name: "Alphabet", ticker: "GOOGL", group: "Hyperscaler" },
  { slug: "amazon", name: "Amazon", ticker: "AMZN", group: "Hyperscaler" },
  { slug: "meta", name: "Meta Platforms", ticker: "META", group: "Hyperscaler" },
  { slug: "oracle", name: "Oracle", ticker: "ORCL", group: "Hyperscaler" },
  { slug: "coreweave", name: "CoreWeave", ticker: "CRWV", group: "Neocloud" },
  { slug: "nebius", name: "Nebius Group", ticker: "NBIS", group: "Neocloud" },
  { slug: "iren", name: "IREN", ticker: "IREN", group: "Neocloud" },
  { slug: "applied-digital", name: "Applied Digital", ticker: "APLD", group: "Neocloud" },
] as const;

export const companyBySlug = (slug: string) => WATCHLIST.find((c) => c.slug === slug);
