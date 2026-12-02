import { signInAction } from "@/lib/admin/actions";
import styles from "../admin.module.css";

/**
 * The emailed link lands here. Opening it does nothing; pressing the button
 * spends the token. That keeps link-scanning mail filters from signing in or
 * using the link up.
 */
export default async function Verify({ searchParams }: { searchParams: Promise<{ t?: string }> }) {
  const token = (await searchParams).t ?? "";
  return (
    <main className={styles.login}>
      <h1 className="h2">Admin sign-in</h1>
      <form className="form" action={signInAction} style={{ marginTop: "var(--space-6)" }}>
        <input type="hidden" name="t" value={token} />
        <button className="btn btn--primary" type="submit">
          Sign in
        </button>
      </form>
    </main>
  );
}
