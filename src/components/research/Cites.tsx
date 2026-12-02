import { formatDate } from "@/lib/research/disclosure";
import type { Citation } from "@/lib/research/types";
import styles from "./research.module.css";

const when = (iso: string) => {
  const t = Date.parse(iso);
  return Number.isNaN(t) ? iso : formatDate(t);
};

/** Inline sources: each a link with the source's own date; the quote is the tooltip. */
export function Cites({ cites }: { cites: Citation[] }) {
  if (!cites.length) return null;
  return (
    <span className={styles.cites}>
      {cites.map((c, i) => (
        <span key={`${c.url}-${i}`}>
          {i ? "; " : "("}
          <a href={c.url} rel="noopener noreferrer nofollow" title={`“${c.quote}”`}>
            {c.title || new URL(c.url).hostname}
          </a>
          , {when(c.date)}
        </span>
      ))}
      )
    </span>
  );
}
