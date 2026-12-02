import Link from "next/link";
import { composeIssueAction } from "@/lib/admin/actions";
import { listIssues } from "@/lib/research/data";
import { AdminShell, StoreDown, attempt, when } from "../_shell";

export default async function Issues() {
  const { value: issues, failed } = await attempt(listIssues, []);
  return (
    <AdminShell title="Issues">
      {failed ? <StoreDown /> : null}
      <p className="small muted">
        An issue gathers the changes from company pages approved since the last one was sent. Nothing is emailed until
        you preview it and confirm twice.
      </p>
      <form action={composeIssueAction} style={{ margin: "var(--space-6) 0" }}>
        <button className="btn" type="submit">
          {issues.some((i) => i.status !== "sent") ? "Open the current draft" : "Compose a new issue"}
        </button>
      </form>
      {issues.length ? (
        <div className="table-scroll">
          <table className="kv">
            <thead>
              <tr>
                <th scope="col">Issue</th>
                <th scope="col">Status</th>
                <th scope="col">Recipients</th>
                <th scope="col">Sent</th>
              </tr>
            </thead>
            <tbody>
              {issues.map((i) => (
                <tr key={i.n}>
                  <th scope="row">
                    <Link className="link" href={`/admin/issues/${i.n}`}>
                      {i.n}: {i.subject || "(no subject yet)"}
                    </Link>
                  </th>
                  <td>{i.status}</td>
                  <td className="num">{i.sentTo.length}</td>
                  <td>{i.status === "draft" ? "—" : when(i.sentAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="muted">No issues yet.</p>
      )}
    </AdminShell>
  );
}
