import Link from "next/link";
import { signOutAction } from "@/lib/admin/actions";
import { requireAdmin } from "@/lib/admin/session";
import styles from "./admin.module.css";

const NAV = [
  ["/admin", "Overview"],
  ["/admin/queue", "Review queue"],
  ["/admin/issues", "Issues"],
  ["/admin/submissions", "Enquiries"],
  ["/admin/subscribers", "Subscribers"],
  ["/admin/corrections", "Corrections"],
  ["/admin/todos", "To supply"],
] as const;

/** Wraps every signed-in admin page: checks the session, then renders the bar. */
export async function AdminShell({ title, children }: { title: string; children: React.ReactNode }) {
  await requireAdmin();
  return (
    <>
      <header className={styles.bar}>
        <strong>munerate</strong>
        <nav className={styles.row} aria-label="Admin">
          {NAV.map(([href, label]) => (
            <Link key={href} href={href}>
              {label}
            </Link>
          ))}
        </nav>
        <form action={signOutAction}>
          <button className={styles.linkButton} type="submit">
            Sign out
          </button>
        </form>
      </header>
      <main className={styles.main}>
        <h1 className="h2">{title}</h1>
        {children}
      </main>
    </>
  );
}

/** Admin reads must not crash the page when the database is missing. */
export async function attempt<T>(fn: () => Promise<T>, fallback: T): Promise<{ value: T; failed: boolean }> {
  try {
    return { value: await fn(), failed: false };
  } catch (e) {
    console.error("[admin] read failed:", e);
    return { value: fallback, failed: true };
  }
}

export function StoreDown() {
  return (
    <p className="notice">
      The database is not reachable. Set <code>DATABASE_URL</code> and reload. Nothing can be reviewed, published or
      sent until it is.
    </p>
  );
}

export const when = (ms?: number) =>
  ms ? new Date(ms).toISOString().replace("T", " ").slice(0, 16) + " UTC" : "—";
