import type { Correction } from "@/lib/research/types";
import { COLLECTIONS, store } from "@/lib/store";
import { AdminShell, StoreDown, attempt, when } from "../_shell";

export default async function Corrections() {
  const { value: rows, failed } = await attempt(() => store.list<Correction>(COLLECTIONS.corrections, 1000), []);
  return (
    <AdminShell title="Corrections">
      {failed ? <StoreDown /> : null}
      {rows.length ? (
        <div className="table-scroll">
          <table className="kv">
            <thead>
              <tr>
                <th scope="col">Page</th>
                <th scope="col">What is wrong</th>
                <th scope="col">Source offered</th>
                <th scope="col">Reply to</th>
                <th scope="col">Received</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(({ id, data: c }) => (
                <tr key={id}>
                  <th scope="row">{c.page || "—"}</th>
                  <td style={{ whiteSpace: "pre-wrap" }}>{c.detail}</td>
                  <td style={{ overflowWrap: "anywhere" }}>{c.source || "—"}</td>
                  <td>{c.email || "—"}</td>
                  <td>{when(c.at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="muted">No corrections received.</p>
      )}
    </AdminShell>
  );
}
