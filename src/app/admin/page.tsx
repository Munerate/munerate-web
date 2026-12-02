import Link from "next/link";
import { runNowAction } from "@/lib/admin/actions";
import { listDrafts, listIssues, listPages, listRuns } from "@/lib/research/data";
import { limits, pipelineReadiness } from "@/lib/research/pipeline/run";
import { WATCHLIST } from "@/lib/research/watchlist";
import { notifyAddress } from "@/lib/mail";
import { COLLECTIONS, store } from "@/lib/store";
import { listSubscribers } from "@/lib/subscribers";
import styles from "./admin.module.css";
import { AdminShell, StoreDown, attempt, when } from "./_shell";

export const maxDuration = 300; // "Run now" runs the pipeline inside this request

export default async function Overview({ searchParams }: { searchParams: Promise<{ run?: string }> }) {
  const q = await searchParams;
  const { value, failed } = await attempt(
    async () => ({
      drafts: await listDrafts(),
      pages: await listPages(),
      issues: await listIssues(),
      runs: await listRuns(),
      subs: await listSubscribers(),
      submissions: (await store.list(COLLECTIONS.submissions, 5000)).length,
      corrections: (await store.list(COLLECTIONS.corrections, 5000)).length,
    }),
    null,
  );
  const notReady = pipelineReadiness();
  const lim = limits();

  return (
    <AdminShell title="Overview">
      {failed || !value ? (
        <StoreDown />
      ) : (
        <>
          <div className={styles.stats}>
            <Link className={styles.stat} href="/admin/queue">
              <b>{value.drafts.filter((d) => d.status === "pending").length}</b>
              <span>Drafts awaiting review</span>
            </Link>
            <div className={styles.stat}>
              <b>
                {value.pages.length}/{WATCHLIST.length}
              </b>
              <span>Company pages published</span>
            </div>
            <Link className={styles.stat} href="/admin/issues">
              <b>{value.issues.filter((i) => i.status === "sent").length}</b>
              <span>Issues sent</span>
            </Link>
            <Link className={styles.stat} href="/admin/subscribers">
              <b>{value.subs.filter((s) => s.status === "confirmed").length}</b>
              <span>Confirmed subscribers</span>
            </Link>
            <Link className={styles.stat} href="/admin/submissions">
              <b>{value.submissions}</b>
              <span>Enquiries</span>
            </Link>
            <Link className={styles.stat} href="/admin/corrections">
              <b>{value.corrections}</b>
              <span>Corrections</span>
            </Link>
          </div>

          <h2 className="h3">Research pipeline</h2>
          {notReady ? (
            <p className="notice">Not ready to run: {notReady}</p>
          ) : (
            <p className="small muted">
              Ready. Each run checks every covered company for new filings and drafts at most {lim.maxCompanies} of
              them, with up to {lim.maxSearches} web searches each. A run only ever adds drafts to the review queue.
            </p>
          )}
          {q.run ? (
            <p className="notice" role="status">
              Run {q.run} finished. Results are in the table below.
            </p>
          ) : null}
          <form className={styles.row} action={runNowAction} style={{ marginTop: "var(--space-4)" }}>
            <select className="form__input" name="slug" style={{ width: "auto" }} aria-label="Company">
              <option value="">All companies with something new</option>
              {WATCHLIST.map((c) => (
                <option key={c.slug} value={c.slug}>
                  {c.name} only (forces a draft)
                </option>
              ))}
            </select>
            <button className="btn" type="submit" disabled={!!notReady}>
              Run now
            </button>
            <span className="small muted">Takes up to five minutes. Uses the Claude API.</span>
          </form>

          <h2 className="h3">Recent runs</h2>
          {value.runs.length ? (
            <div className="table-scroll">
              <table className="kv">
                <thead>
                  <tr>
                    <th scope="col">Run</th>
                    <th scope="col">Started</th>
                    <th scope="col">Outcome</th>
                    <th scope="col">Tokens in / out</th>
                  </tr>
                </thead>
                <tbody>
                  {value.runs.slice(0, 12).map((r) => (
                    <tr key={r.runId}>
                      <th scope="row">
                        {r.runId}
                        <div className="small muted">{r.trigger}</div>
                      </th>
                      <td>{when(r.startedAt)}</td>
                      <td>
                        <ul className={styles.issueList}>
                          {r.companies
                            .filter((c) => c.outcome !== "skipped")
                            .map((c, i) => (
                              <li key={i} className={c.outcome === "failed" ? styles.error : undefined}>
                                {c.slug}: {c.outcome}. {c.detail}
                              </li>
                            ))}
                          <li className="muted">
                            {r.companies.filter((c) => c.outcome === "skipped").length} with nothing new
                          </li>
                        </ul>
                      </td>
                      <td className="num">
                        {r.usage.inputTokens.toLocaleString("en")} / {r.usage.outputTokens.toLocaleString("en")}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="muted">No runs yet.</p>
          )}

          <h2 className="h3">Delivery</h2>
          <p className="small muted">
            Enquiry inbox (NOTIFY_EMAIL): {notifyAddress() ? "set" : "NOT SET — enquiries are stored but not emailed"}.
          </p>
        </>
      )}
    </AdminShell>
  );
}
