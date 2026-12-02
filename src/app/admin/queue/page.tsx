import Link from "next/link";
import { listDrafts } from "@/lib/research/data";
import { companyBySlug } from "@/lib/research/watchlist";
import { AdminShell, StoreDown, attempt, when } from "../_shell";

export default async function Queue({ searchParams }: { searchParams: Promise<{ approved?: string }> }) {
  const q = await searchParams;
  const { value: drafts, failed } = await attempt(listDrafts, []);
  const pending = drafts.filter((d) => d.status === "pending");
  const decided = drafts.filter((d) => d.status !== "pending").slice(0, 30);

  return (
    <AdminShell title="Review queue">
      {q.approved ? (
        <p className="notice" role="status">
          Published. The company page is live and will be offered for the next issue.
        </p>
      ) : null}
      {failed ? <StoreDown /> : null}
      <p className="small muted">
        Nothing here is public. A draft becomes a company page only when you approve it.
      </p>

      <h2 className="h3">Awaiting review</h2>
      {pending.length ? (
        <div className="table-scroll">
          <table className="kv">
            <thead>
              <tr>
                <th scope="col">Company</th>
                <th scope="col">Why it ran</th>
                <th scope="col">Checks</th>
                <th scope="col">Drafted</th>
              </tr>
            </thead>
            <tbody>
              {pending.map((d) => (
                <tr key={d.id}>
                  <th scope="row">
                    <Link className="link" href={`/admin/queue/${encodeURIComponent(d.id)}`}>
                      {companyBySlug(d.slug)?.name ?? d.slug}
                    </Link>
                  </th>
                  <td>{d.trigger}</td>
                  <td>
                    {d.issues.filter((i) => i.level === "error").length} removed ·{" "}
                    {d.issues.filter((i) => i.level === "warning").length} to check
                  </td>
                  <td>{when(d.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="muted">Nothing awaiting review.</p>
      )}

      <h2 className="h3">Decided</h2>
      {decided.length ? (
        <div className="table-scroll">
          <table className="kv">
            <tbody>
              {decided.map((d) => (
                <tr key={d.id}>
                  <th scope="row">
                    <Link className="link" href={`/admin/queue/${encodeURIComponent(d.id)}`}>
                      {companyBySlug(d.slug)?.name ?? d.slug}
                    </Link>
                  </th>
                  <td>{d.status}</td>
                  <td>{when(d.decidedAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="muted">Nothing decided yet.</p>
      )}
    </AdminShell>
  );
}
