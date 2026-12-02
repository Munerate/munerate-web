import { redirect } from "next/navigation";
import { requestLinkAction } from "@/lib/admin/actions";
import { adminEmail, isAdmin } from "@/lib/admin/session";
import styles from "../admin.module.css";

export default async function Login({ searchParams }: { searchParams: Promise<{ sent?: string; expired?: string }> }) {
  if (await isAdmin()) redirect("/admin");
  const q = await searchParams;
  return (
    <main className={styles.login}>
      <h1 className="h2">Admin sign-in</h1>
      {q.sent ? (
        <p className="notice" role="status" style={{ marginTop: "var(--space-6)" }}>
          If that address is the owner&apos;s, a sign-in link is on its way. It works once and expires in 15 minutes.
        </p>
      ) : (
        <form className="form" action={requestLinkAction} style={{ marginTop: "var(--space-6)" }}>
          {q.expired ? (
            <p className="form__error" role="alert">
              That link has expired or was already used. Request a new one.
            </p>
          ) : null}
          <div className="form__field">
            <label className="form__label" htmlFor="admin-email">
              Email address
            </label>
            <input id="admin-email" className="form__input" type="email" name="email" required autoComplete="email" />
          </div>
          <button className="btn btn--primary" type="submit">
            Send sign-in link
          </button>
          {adminEmail() ? null : (
            <p className="form__hint">ADMIN_EMAIL is not set, so no link can be sent from this deployment.</p>
          )}
        </form>
      )}
    </main>
  );
}
