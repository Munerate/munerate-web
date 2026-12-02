import { listSubscribers } from "@/lib/subscribers";
import styles from "../admin.module.css";
import { AdminShell, StoreDown, attempt } from "../_shell";

export default async function Subscribers() {
  const { value: subs, failed } = await attempt(listSubscribers, []);
  const count = (s: string) => subs.filter((x) => x.status === s).length;
  return (
    <AdminShell title="Subscribers">
      {failed ? <StoreDown /> : null}
      <div className={styles.stats}>
        <div className={styles.stat}>
          <b>{count("confirmed")}</b>
          <span>Confirmed</span>
        </div>
        <div className={styles.stat}>
          <b>{count("pending")}</b>
          <span>Awaiting confirmation</span>
        </div>
        <div className={styles.stat}>
          <b>{count("unsubscribed")}</b>
          <span>Unsubscribed</span>
        </div>
      </div>
      <p className="small muted" style={{ marginTop: "var(--space-6)", maxWidth: "var(--measure)" }}>
        Counts only, by design. Issues go to confirmed addresses and to nobody else. Each row holds an address, a status
        and timestamps: no names, no IP addresses, no open or click tracking.
      </p>
    </AdminShell>
  );
}
