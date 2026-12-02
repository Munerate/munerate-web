import type { Metadata } from "next";
import styles from "./admin.module.css";

/**
 * Private admin area. Never linked from the public site, never indexed, and
 * never cached. Each page checks the session itself (see _shell.tsx); each
 * mutation checks it again (src/lib/admin/actions.ts).
 */
export const metadata: Metadata = {
  title: "munerate admin",
  robots: { index: false, follow: false, nocache: true, googleBot: { index: false, follow: false } },
};

export const dynamic = "force-dynamic";

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return <div className={styles.shell}>{children}</div>;
}
