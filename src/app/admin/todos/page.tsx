import { TODOS } from "@/content/todos";
import { AdminShell } from "../_shell";

export default function Todos() {
  const rows = Object.entries(TODOS);
  return (
    <AdminShell title="To supply before launch">
      <p className="small muted">
        {rows.length} facts the site needs and does not have. Each shows on its page as a visible “To be supplied”
        marker instead of a guess.
      </p>
      <div className="table-scroll" style={{ marginTop: "var(--space-6)" }}>
        <table className="kv">
          <thead>
            <tr>
              <th scope="col">What is needed</th>
              <th scope="col">Where it appears</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(([id, t]) => (
              <tr key={id}>
                <th scope="row" style={{ width: "60%" }}>
                  {t.need}
                </th>
                <td>{t.where}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </AdminShell>
  );
}
