/** Store accessors for research. Server only. */
import "server-only";
import { COLLECTIONS, store, storeAvailable } from "@/lib/store";
import type { CompanyState, Draft, Issue, PublishedPage, RunRecord } from "./types";

/** Reads never take a public page down: no store, no rows. */
async function safe<T>(fn: () => Promise<T>, fallback: T): Promise<T> {
  if (!storeAvailable()) return fallback;
  try {
    return await fn();
  } catch (e) {
    console.error("[research] store read failed:", e);
    return fallback;
  }
}

export const getPage = (slug: string) =>
  safe(async () => (await store.get<PublishedPage>(COLLECTIONS.researchPages, slug))?.data ?? null, null);

export const listPages = () =>
  safe(async () => (await store.list<PublishedPage>(COLLECTIONS.researchPages)).map((d) => d.data), [] as PublishedPage[]);

export const putPage = (page: PublishedPage) => store.put(COLLECTIONS.researchPages, page.slug, page);

export const draftId = (d: Pick<Draft, "slug" | "runId">) => `${d.slug}-${d.runId}`;

export const getDraft = async (id: string) => (await store.get<Draft>(COLLECTIONS.researchDrafts, id))?.data ?? null;

export const listDrafts = async () =>
  (await store.list<Draft>(COLLECTIONS.researchDrafts)).map((d) => ({ id: d.id, ...d.data }));

export const putDraft = (d: Draft) => store.put(COLLECTIONS.researchDrafts, draftId(d), d);

export const listIssues = () =>
  safe(
    async () => (await store.list<Issue>(COLLECTIONS.researchIssues)).map((d) => d.data).sort((a, b) => b.n - a.n),
    [] as Issue[],
  );

export const getIssue = (n: number) =>
  safe(async () => (await store.get<Issue>(COLLECTIONS.researchIssues, String(n)))?.data ?? null, null);

export const putIssue = (i: Issue) => store.put(COLLECTIONS.researchIssues, String(i.n), i);

export const listSentIssues = async () => (await listIssues()).filter((i) => i.status === "sent");

// Runs and per-company state share a collection; state rows are prefixed.
const STATE = "state:";

export const getState = async (slug: string): Promise<CompanyState> =>
  (await store.get<CompanyState>(COLLECTIONS.researchRuns, STATE + slug))?.data ?? { seen: [], lastNewsSweepAt: 0 };

export const putState = (slug: string, s: CompanyState) => store.put(COLLECTIONS.researchRuns, STATE + slug, s);

export const putRun = (r: RunRecord) => store.put(COLLECTIONS.researchRuns, `run:${r.runId}`, r);

export const listRuns = async () =>
  (await store.list<RunRecord>(COLLECTIONS.researchRuns))
    .filter((d) => d.id.startsWith("run:"))
    .map((d) => d.data);

const LOCK = "lock";
const LOCK_MS = 10 * 60_000;

/** One run at a time. A lock older than ten minutes is treated as abandoned. */
export async function takeLock(runId: string): Promise<boolean> {
  const cur = await store.get<{ runId: string; at: number }>(COLLECTIONS.researchRuns, LOCK);
  if (cur && Date.now() - cur.data.at < LOCK_MS) return false;
  await store.put(COLLECTIONS.researchRuns, LOCK, { runId, at: Date.now() });
  return true;
}

export const releaseLock = () => store.remove(COLLECTIONS.researchRuns, LOCK);
