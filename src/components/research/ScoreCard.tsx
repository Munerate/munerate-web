import Link from "next/link";
import type { ScoreResult } from "@/lib/research/types";
import styles from "./research.module.css";

/** The score with every part shown: input, sub-score and weight. No letter grade, on purpose. */
export function ScoreCard({ score }: { score: ScoreResult }) {
  return (
    <div className={`plate ${styles.score}`}>
      <div>
        <p className="eyebrow">Munerate score</p>
        <div className={styles.scoreValue}>{score.score ?? "—"}</div>
        <p className={styles.scoreOf}>
          {score.score == null ? "Not scored: too few inputs disclosed" : "out of 100"}
        </p>
        <p className="small muted" style={{ marginTop: "var(--space-4)" }}>
          Method v{score.methodVersion}. {Math.round(score.coverage * 100)}% of the method&apos;s weight could be computed
          from disclosed figures. Not a credit rating.{" "}
          <Link href="/research/method" style={{ color: "var(--mint)", textDecoration: "underline" }}>
            Full method
          </Link>
        </p>
      </div>
      <ul className={styles.parts}>
        {score.parts.map((p) => (
          <li className={styles.part} key={p.key}>
            <span className={styles.partLabel}>{p.label}</span>
            <span className={styles.partNum}>{p.score == null ? "n/a" : p.score}</span>
            <span className={styles.bar} aria-hidden="true">
              <span style={{ width: `${p.score ?? 0}%` }} />
            </span>
            <span className={styles.partMeta}>
              {p.inputLabel}: {p.input == null ? (p.score == null ? "not disclosed" : "at the limit") : p.input} · weight{" "}
              {Math.round(p.weight * 100)}%
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
