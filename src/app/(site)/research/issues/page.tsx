import type { Metadata } from "next";
import Link from "next/link";
import { Disclosure } from "@/components/research/Disclosure";
import { PageHero } from "@/components/site/PageHero";
import { formatDate } from "@/lib/research/disclosure";
import { sentIssues } from "@/lib/research/public";

export const metadata: Metadata = {
  title: "Issues — Compute Credit Watch",
  description: "Every issue of Compute Credit Watch, as sent.",
};

export default async function Issues() {
  const issues = await sentIssues().catch(() => []);
  return (
    <>
      <PageHero eyebrow="Compute Credit Watch" title="Issues" lede="Every issue, as it was sent to subscribers." />
      <div className="page-body">
        <section className="section">
          <div className="wrap">
            {issues.length ? (
              <div className="grid-2">
                {issues.map((i) => (
                  <Link className="card" key={i.n} href={`/research/issues/${i.n}`}>
                    <p className="eyebrow" style={{ margin: 0 }}>
                      Issue {i.n} · {formatDate(i.sentAt ?? i.createdAt)}
                    </p>
                    <h2 className="h3">{i.subject}</h2>
                    <p>{i.items.map((it) => it.name).join(" · ")}</p>
                    <span className="card__more">Read</span>
                  </Link>
                ))}
              </div>
            ) : (
              <p className="muted">The first issue is in preparation. Nothing has been sent yet.</p>
            )}
            <p className="small" style={{ marginTop: "var(--space-8)" }}>
              <Link className="link" href="/research#subscribe">
                Subscribe
              </Link>
            </p>
          </div>
        </section>
        <section className="section">
          <div className="wrap">
            <Disclosure updatedAt={issues[0]?.sentAt} />
          </div>
        </section>
      </div>
    </>
  );
}
