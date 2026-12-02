import { notFound } from "next/navigation";
import { Cites } from "@/components/research/Cites";
import { ScoreCard } from "@/components/research/ScoreCard";
import { approveDraftAction, rejectDraftAction, saveDraftAction } from "@/lib/admin/actions";
import { getDraft } from "@/lib/research/data";
import { formatMetric } from "@/lib/research/diff";
import { METRIC_LABELS } from "@/lib/research/score";
import { METRIC_KEYS, type Citation, type Statement } from "@/lib/research/types";
import { companyBySlug } from "@/lib/research/watchlist";
import styles from "../../admin.module.css";
import { AdminShell, attempt, when } from "../../_shell";

const ERRORS: Record<string, string> = {
  json: "That is not valid JSON. Nothing was saved.",
  unusable: "After validation nothing sound was left, so it was not saved or published.",
  confirm: "Tick the confirmation box to publish.",
};

const flag = (c: Citation) => (c.verified === "yes" ? "quote found" : c.verified === "no" ? "QUOTE NOT FOUND" : "not checked");

function Quotes({ cites }: { cites: Citation[] }) {
  return (
    <ul className={styles.issueList} style={{ marginTop: "var(--space-2)" }}>
      {cites.map((c, i) => (
        <li key={i} className={c.verified === "no" ? styles.error : "muted"}>
          [{flag(c)}] “{c.quote}”
        </li>
      ))}
    </ul>
  );
}

function Block({ title, items }: { title: string; items: Statement[] }) {
  return (
    <>
      <h2 className="h3">{title}</h2>
      {items.length ? (
        <ul className={styles.issueList}>
          {items.map((s, i) => (
            <li key={i}>
              <span style={{ fontSize: "var(--fs-body)" }}>
                {s.text}
                <Cites cites={s.cites} />
              </span>
              <Quotes cites={s.cites} />
            </li>
          ))}
        </ul>
      ) : (
        <p className="muted">None.</p>
      )}
    </>
  );
}

export default async function DraftPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string; saved?: string }>;
}) {
  const id = decodeURIComponent((await params).id);
  const q = await searchParams;
  const { value: draft } = await attempt(() => getDraft(id), null);
  if (!draft) notFound();
  const name = companyBySlug(draft.slug)?.name ?? draft.slug;
  const pending = draft.status === "pending";
  const errors = draft.issues.filter((i) => i.level === "error");
  const warnings = draft.issues.filter((i) => i.level === "warning");

  return (
    <AdminShell title={`${name}: draft`}>
      <p className="small muted">
        Status: {draft.status}. Drafted {when(draft.createdAt)}. {draft.trigger}. Figures as of {draft.data.asOf}.
      </p>
      {q.error ? (
        <p className="notice" role="alert">
          {ERRORS[q.error] ?? "Something went wrong."}
        </p>
      ) : null}
      {q.saved ? (
        <p className="notice" role="status">
          Saved, re-validated and re-scored.
        </p>
      ) : null}

      <h2 className="h3">Changes against the published page</h2>
      <ul className={styles.issueList}>
        {draft.diff.map((d, i) => (
          <li key={i}>{d}</li>
        ))}
      </ul>

      <h2 className="h3">Checks</h2>
      <ul className={styles.issueList}>
        {errors.map((i, n) => (
          <li key={`e${n}`} className={styles.error}>
            Removed · {i.where}: {i.message}
          </li>
        ))}
        {warnings.map((i, n) => (
          <li key={`w${n}`} className={styles.warning}>
            Check · {i.where}: {i.message}
          </li>
        ))}
        {!draft.issues.length ? <li className="muted">No issues raised.</li> : null}
      </ul>

      <h2 className="h3">Score (computed in code from the inputs below)</h2>
      <ScoreCard score={draft.score} />

      <h2 className="h3">Inputs</h2>
      <div className="table-scroll">
        <table className="kv">
          <tbody>
            {METRIC_KEYS.map((k) => {
              const m = draft.data.metrics[k];
              return (
                <tr key={k}>
                  <th scope="row">{METRIC_LABELS[k].label}</th>
                  <td className="num">{formatMetric(m.value, METRIC_LABELS[k].unit)}</td>
                  <td>
                    <Cites cites={m.cites} />
                    <Quotes cites={m.cites} />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <h2 className="h3">Debt stack</h2>
      <div className="table-scroll">
        <table className="kv">
          <tbody>
            {draft.data.debt.map((d, i) => (
              <tr key={i}>
                <th scope="row">
                  {d.name}
                  <div className="small muted">
                    {d.type} · {d.rate ?? "rate not stated"} · matures {d.maturity ?? "not stated"}
                  </div>
                </th>
                <td className="num">{formatMetric(d.principalUsdM, "usdm")}</td>
                <td>
                  {d.notes}
                  <Cites cites={d.cites} />
                  <Quotes cites={d.cites} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Block title="Summary" items={draft.data.summary} />
      <Block title="Maturities" items={draft.data.maturities} />
      <Block title="Customer concentration" items={draft.data.concentration} />
      <Block title="Depreciation assumptions" items={draft.data.depreciation} />

      <h2 className="h3">Published ratings</h2>
      <ul className={styles.issueList}>
        {draft.data.ratings.map((r, i) => (
          <li key={i}>
            {r.agency} · {r.rating}
            {r.outlook ? ` · ${r.outlook}` : ""} · {r.subject} · {r.date}
            <Cites cites={r.cites} />
            <Quotes cites={r.cites} />
          </li>
        ))}
        {!draft.data.ratings.length ? <li className="muted">None found.</li> : null}
      </ul>
      <Block title="On the rating methods" items={draft.data.ratingsView} />

      <h2 className="h3">Sources read</h2>
      <ul className={styles.issueList}>
        {draft.sources.map((s, i) => (
          <li key={i}>
            <a className="link" href={s.url} rel="noopener noreferrer">
              {s.title || s.url}
            </a>{" "}
            · {s.date}
            {s.note ? <span className="muted"> · {s.note}</span> : null}
          </li>
        ))}
      </ul>

      {pending ? (
        <>
          <h2 className="h3">Edit</h2>
          <p className="small muted">
            Edit the record as JSON. On save it goes through the same validators: anything uncited is removed again,
            and the score is recomputed.
          </p>
          <form className="form" action={saveDraftAction} style={{ maxWidth: "none" }}>
            <input type="hidden" name="id" value={id} />
            <textarea
              className={`form__input ${styles.json}`}
              name="json"
              spellCheck={false}
              aria-label="Draft JSON"
              defaultValue={JSON.stringify(draft.data, null, 2)}
            />
            <div>
              <button className="btn" type="submit">
                Save edits
              </button>
            </div>
          </form>

          <h2 className="h3">Decide</h2>
          <form className={styles.danger} action={approveDraftAction}>
            <input type="hidden" name="id" value={id} />
            <label className="form__check">
              <input type="checkbox" name="confirm" value="yes" required />
              <span>
                I have checked the figures and sentences above against their sources. Publish this as the public page
                for {name}.
              </span>
            </label>
            <div>
              <button className="btn btn--primary" type="submit">
                Approve and publish
              </button>
            </div>
          </form>
          <form action={rejectDraftAction} style={{ marginTop: "var(--space-4)" }}>
            <input type="hidden" name="id" value={id} />
            <button className="btn" type="submit">
              Reject draft
            </button>
          </form>
        </>
      ) : null}
    </AdminShell>
  );
}
