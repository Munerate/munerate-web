import Link from "next/link";
import { formatDate } from "@/lib/research/disclosure";
import { sentIssues } from "@/lib/research/public";

/**
 * The most recent sent issue, for the homepage and the research index.
 * With nothing sent, or no database, it renders nothing: no placeholder
 * research and no apology for its absence.
 */
export async function LatestIssue() {
  let latest = null;
  try {
    latest = (await sentIssues())[0] ?? null;
  } catch {
    latest = null;
  }

  if (!latest) return null;

  return (
    <Link className="card" href={`/research/issues/${latest.n}`}>
      <p className="eyebrow" style={{ margin: 0 }}>
        Issue {latest.n} · {formatDate(latest.sentAt ?? latest.createdAt)}
      </p>
      <h3 className="h3">{latest.subject}</h3>
      <p>{latest.items.map((i) => i.name).join(" · ")}</p>
      <span className="card__more">Read the issue</span>
    </Link>
  );
}
