/**
 * Cached reads for public pages. Pages that use these stay static and are
 * refreshed when an admin approves or sends something (revalidateTag), or
 * hourly at the latest. A missing database yields empty results, never an
 * error: the site must render with nothing published.
 */
import "server-only";
import { unstable_cache } from "next/cache";
import { getIssue, getPage, listIssues, listPages } from "./data";

export const RESEARCH_TAG = "research";
const opts = { tags: [RESEARCH_TAG], revalidate: 3600 };

export const publishedPages = unstable_cache(async () => listPages(), ["research-pages"], opts);
export const publishedPage = unstable_cache(async (slug: string) => getPage(slug), ["research-page"], opts);
export const sentIssues = unstable_cache(
  async () => (await listIssues()).filter((i) => i.status === "sent"),
  ["research-issues"],
  opts,
);
export const sentIssue = unstable_cache(
  async (n: number) => {
    const i = await getIssue(n);
    return i && i.status === "sent" ? i : null;
  },
  ["research-issue"],
  opts,
);
