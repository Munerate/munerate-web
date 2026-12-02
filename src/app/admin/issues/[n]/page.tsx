import { notFound } from "next/navigation";
import { deleteIssueAction, saveIssueAction, sendIssueAction } from "@/lib/admin/actions";
import { getIssue } from "@/lib/research/data";
import { renderIssue } from "@/lib/research/issue-email";
import { abs } from "@/lib/research/urls";
import { confirmedSubscribers } from "@/lib/subscribers";
import styles from "../../admin.module.css";
import { AdminShell, attempt, when } from "../../_shell";

export const maxDuration = 300; // a send batch runs inside this request

const ERRORS: Record<string, string> = {
  confirm: "Not sent. Tick the box and type the phrase exactly as shown.",
  empty: "Not sent. An issue needs a subject and at least one company.",
};

export default async function IssuePage({
  params,
  searchParams,
}: {
  params: Promise<{ n: string }>;
  searchParams: Promise<{ error?: string; saved?: string; batch?: string; failed?: string; remaining?: string }>;
}) {
  const n = Number((await params).n);
  const q = await searchParams;
  const { value: issue } = await attempt(() => getIssue(n), null);
  if (!issue) notFound();
  const { value: subs } = await attempt(confirmedSubscribers, []);
  const remaining = subs.filter((s) => !issue.sentTo.includes(s.id)).length;
  const mail = renderIssue(issue, { page: abs("/research/unsubscribe?t=(each recipient gets their own link)") });

  return (
    <AdminShell title={`Issue ${issue.n}`}>
      <p className="small muted">
        Status: {issue.status}. {issue.status === "draft" ? `${subs.length} confirmed subscriber(s) would receive it.` : `Sent to ${issue.sentTo.length}; ${remaining} remaining. Started ${when(issue.sentAt)}.`}
      </p>
      {q.error ? (
        <p className="notice" role="alert">
          {ERRORS[q.error] ?? "Something went wrong."}
        </p>
      ) : null}
      {q.saved ? (
        <p className="notice" role="status">
          Saved.
        </p>
      ) : null}
      {q.batch ? (
        <p className="notice" role="status">
          Batch done: {q.batch} sent, {q.failed ?? 0} failed, {q.remaining ?? 0} remaining.
        </p>
      ) : null}

      {issue.status === "draft" ? (
        <>
          <h2 className="h3">Compose</h2>
          <form className="form" action={saveIssueAction} style={{ maxWidth: "48rem" }}>
            <input type="hidden" name="n" value={issue.n} />
            <div className="form__field">
              <label className="form__label" htmlFor="issue-subject">
                Subject
              </label>
              <input id="issue-subject" className="form__input" name="subject" defaultValue={issue.subject} maxLength={140} required />
            </div>
            <div className="form__field">
              <label className="form__label" htmlFor="issue-intro">
                Introduction <span className="form__optional">(optional)</span>
              </label>
              <textarea id="issue-intro" className="form__input" name="intro" defaultValue={issue.intro} maxLength={4000} />
              <p className="form__hint">
                This text is yours and is not machine-checked. Keep to what the linked pages cite: no claim about a
                company or rating agency that the sources do not support, nothing about individuals, no
                recommendation, nothing about returns.
              </p>
            </div>
            <fieldset className="form__field" style={{ border: 0, padding: 0, margin: 0 }}>
              <legend className="form__label">Companies in this issue</legend>
              {issue.items.length ? (
                issue.items.map((it) => (
                  <label className="form__check" key={it.slug}>
                    <input type="checkbox" name="item" value={it.slug} defaultChecked />
                    <span>
                      <strong style={{ color: "var(--ink)" }}>{it.name}</strong>: {it.changes.join(" ")}
                    </span>
                  </label>
                ))
              ) : (
                <p className="muted">No company page has been approved since the last issue.</p>
              )}
            </fieldset>
            <div>
              <button className="btn" type="submit">
                Save
              </button>
            </div>
          </form>
        </>
      ) : null}

      <h2 className="h3">Preview: exactly what is sent</h2>
      <p className="small muted">Subject line: {mail.subject}</p>
      <iframe className={styles.preview} title="Email preview" sandbox="" srcDoc={mail.html} />
      <details style={{ marginTop: "var(--space-4)" }}>
        <summary className="small">Plain-text version</summary>
        <pre className={styles.pre}>{mail.text}</pre>
      </details>

      {issue.status === "draft" ? (
        <>
          <h2 className="h3">Send</h2>
          <form className={styles.danger} action={sendIssueAction}>
            <input type="hidden" name="n" value={issue.n} />
            <p className="small" style={{ margin: 0 }}>
              This emails {subs.length} confirmed subscriber(s) and publishes the issue in the public archive. It
              cannot be recalled. Save any edits first.
            </p>
            <label className="form__check">
              <input type="checkbox" name="confirm" value="yes" required />
              <span>I have read the preview above and approve this issue for sending.</span>
            </label>
            <div className="form__field">
              <label className="form__label" htmlFor="issue-typed">
                Type SEND {issue.n} to confirm
              </label>
              <input id="issue-typed" className="form__input" name="typed" autoComplete="off" required />
            </div>
            <div>
              <button className="btn btn--primary" type="submit">
                Send issue {issue.n}
              </button>
            </div>
          </form>
          <form action={deleteIssueAction} style={{ marginTop: "var(--space-4)" }}>
            <input type="hidden" name="n" value={issue.n} />
            <button className="btn" type="submit">
              Discard this draft
            </button>
          </form>
        </>
      ) : null}

      {issue.status === "sending" ? (
        <>
          <h2 className="h3">Continue sending</h2>
          <form className={styles.danger} action={sendIssueAction}>
            <input type="hidden" name="n" value={issue.n} />
            <p className="small" style={{ margin: 0 }}>
              {remaining} confirmed subscriber(s) have not received this issue yet. Nobody is sent it twice.
            </p>
            <div>
              <button className="btn btn--primary" type="submit">
                Send the next batch
              </button>
            </div>
          </form>
        </>
      ) : null}
    </AdminShell>
  );
}
