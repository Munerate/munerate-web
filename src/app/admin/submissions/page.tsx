import { audienceBySlug } from "@/content/site";
import { COLLECTIONS, store } from "@/lib/store";
import type { Submission } from "@/lib/submissions";
import { AdminShell, StoreDown, attempt, when } from "../_shell";

export default async function Submissions() {
  const { value: rows, failed } = await attempt(() => store.list<Submission>(COLLECTIONS.submissions, 2000), []);
  return (
    <AdminShell title="Enquiries">
      {failed ? <StoreDown /> : null}
      <p className="small muted">
        Every access-form submission, newest first, whether or not the notification email went through.{" "}
        <a className="link" href="/admin/submissions/export">
          Download as CSV
        </a>
      </p>
      {rows.length ? (
        <div className="table-scroll" style={{ marginTop: "var(--space-6)" }}>
          <table className="kv">
            <thead>
              <tr>
                <th scope="col">Who</th>
                <th scope="col">Request</th>
                <th scope="col">Asset · size · timeline</th>
                <th scope="col">Notes</th>
                <th scope="col">Received</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(({ id, data: s }) => (
                <tr key={id}>
                  <th scope="row">
                    {s.name}
                    <div className="small muted">
                      {s.title ? `${s.title}, ` : ""}
                      {s.firm}
                    </div>
                    <div className="small">
                      <a className="link" href={`mailto:${s.email}`}>
                        {s.email}
                      </a>
                    </div>
                  </th>
                  <td>{audienceBySlug(s.kind)?.cta ?? s.kind}</td>
                  <td>
                    {s.assetType} · {s.size} · {s.timeline}
                  </td>
                  <td style={{ whiteSpace: "pre-wrap" }}>{s.notes || "—"}</td>
                  <td>
                    {when(s.at)}
                    {s.emailed ? "" : <div className="small">not emailed</div>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="muted" style={{ marginTop: "var(--space-6)" }}>
          No enquiries yet.
        </p>
      )}
    </AdminShell>
  );
}
