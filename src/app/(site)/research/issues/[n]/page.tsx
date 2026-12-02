import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Disclosure } from "@/components/research/Disclosure";
import { PageHero } from "@/components/site/PageHero";
import { formatDate } from "@/lib/research/disclosure";
import { sentIssue } from "@/lib/research/public";

type Params = { params: Promise<{ n: string }> };

async function load(raw: string) {
  const n = Number(raw);
  if (!Number.isInteger(n) || n < 1) return null;
  return sentIssue(n).catch(() => null);
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const issue = await load((await params).n);
  return issue
    ? { title: `Issue ${issue.n}: ${issue.subject} — Compute Credit Watch` }
    : { title: "Not found — munerate" };
}

export default async function IssuePage({ params }: Params) {
  const issue = await load((await params).n);
  if (!issue) notFound(); // drafts are never public
  const when = issue.sentAt ?? issue.createdAt;

  return (
    <>
      <PageHero eyebrow={`Compute Credit Watch · Issue ${issue.n} · ${formatDate(when)}`} title={issue.subject} />
      <div className="page-body">
        <section className="section">
          <div className="wrap">
            {issue.intro ? (
              <div className="prose" style={{ whiteSpace: "pre-wrap" }}>
                {issue.intro}
              </div>
            ) : null}
            {issue.items.map((it) => (
              <article key={it.slug} style={{ marginTop: "var(--space-12)" }}>
                <h2 className="h2">{it.name}</h2>
                <div className="prose" style={{ marginTop: "var(--space-4)" }}>
                  <ul>
                    {it.changes.map((c, i) => (
                      <li key={i}>{c}</li>
                    ))}
                  </ul>
                  <p>
                    <Link href={`/research/${it.slug}`}>Full page with sources</Link>
                  </p>
                </div>
              </article>
            ))}
          </div>
        </section>
        <section className="section">
          <div className="wrap">
            <Disclosure updatedAt={when} />
          </div>
        </section>
      </div>
    </>
  );
}
