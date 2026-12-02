import type { Metadata } from "next";
import Link from "next/link";
import { Disclosure } from "@/components/research/Disclosure";
import { LatestIssue } from "@/components/research/LatestIssue";
import { SubscribeForm } from "@/components/research/SubscribeForm";
import styles from "@/components/research/research.module.css";
import { PageHero } from "@/components/site/PageHero";
import { Status } from "@/components/site/Status";
import { Todo } from "@/components/site/Todo";
import { publishedPages } from "@/lib/research/public";
import { WATCHLIST } from "@/lib/research/watchlist";

export const metadata: Metadata = {
  title: "Compute Credit Watch — munerate",
  description:
    "A recurring report on how listed neoclouds and hyperscalers finance their AI buildout. Public information only. Opinion, not advice.",
};

export default async function Research() {
  const pages = await publishedPages().catch(() => []);
  const live = new Map(pages.map((p) => [p.slug, p]));
  const updated = pages.length ? Math.max(...pages.map((p) => p.approvedAt)) : undefined;

  return (
    <>
      <PageHero
        eyebrow="Research"
        title="Compute Credit Watch"
        lede="A recurring report on how listed neoclouds and hyperscalers finance their AI buildout: the debt, when it falls due, who the customers are, and how long the chips are assumed to last. Public information only, every claim cited."
      >
        <div className="btn-row">
          <a className="btn btn--primary" href="#subscribe">
            Subscribe
          </a>
          <Link className="btn" href="/research/method">
            How the score works
          </Link>
        </div>
      </PageHero>

      <div className="page-body">
        <section className="section">
          <div className="wrap grid-2">
            <div>
              <p className="eyebrow">What it is</p>
              <h2 className="h2">One page per company, rebuilt when the public record changes</h2>
            </div>
            <div className="prose">
              <p>
                Each company page sets out the debt stack, the maturities, customer concentration and the depreciation
                assumptions for servers and chips, then a Munerate score with every input shown and the published
                ratings beside it.
              </p>
              <p>
                The sources are public: filings, earnings materials, bond and loan terms, rating actions and credible
                news. Every figure and every sentence links to its source and carries the source&apos;s date. When new
                public information lands, the page is redrafted, reviewed by a person, and only then published.
              </p>
              <p>
                It is our opinion. It is not advice, and it makes no recommendation to buy, sell or hold anything.
              </p>
            </div>
          </div>
        </section>

        <section className="section">
          <div className="wrap grid-2">
            <div>
              <p className="eyebrow">House view</p>
              <h2 className="h2">We are sceptical of the centralised buildout</h2>
            </div>
            <div className="prose">
              <p>
                Our view is that compute should be distributed: across many owners, many sites and many kinds of
                machine. We are sceptical of the centralised AI buildout in the United States, and this report is
                where we test that scepticism against what companies and rating agencies actually publish.
              </p>
              <p>
                We have an interest, and you should know it. Munerate is building a financial rail for machine
                financing and an open-source inference network. We stand to benefit if compute is distributed.
              </p>
              <p>
                So the report is built to be checked. We critique methods and assumptions, never individuals. We say
                nothing about a company or a rating agency that the cited sources do not support. If we are wrong,{" "}
                <Link href="/research/corrections">tell us</Link> and we will correct the page.
              </p>
            </div>
          </div>
        </section>

        <section className="section">
          <div className="wrap">
            <div className="section__head">
              <p className="eyebrow">Latest issue</p>
              <h2 className="h2">By email, when something changes</h2>
            </div>
            <LatestIssue />
            <p className="small" style={{ marginTop: "var(--space-6)" }}>
              <Link className="link" href="/research/issues">
                All issues
              </Link>
            </p>
          </div>
        </section>

        <section className="section">
          <div className="wrap">
            <div className="section__head">
              <p className="eyebrow">Coverage</p>
              <h2 className="h2">Listed companies we read</h2>
              <p className="lede">
                A name on this list means one thing: it is a listed company whose public filings we read. Nothing else
                is stated about any company until its page has been reviewed and published.
              </p>
              <p className="small muted" style={{ marginTop: "var(--space-4)" }}>
                <Status kind="development">In preparation</Status>{" "}
                <span style={{ marginLeft: "var(--space-3)" }}>
                  Coverage list: <Todo id="research-watchlist" />
                </span>
              </p>
            </div>
            {(["Neocloud", "Hyperscaler"] as const).map((group) => (
              <div key={group} style={{ marginTop: "var(--space-8)" }}>
                <h3 className="eyebrow">{group}s</h3>
                <ul className={styles.coverage}>
                  {WATCHLIST.filter((c) => c.group === group).map((c) => (
                    <li key={c.slug}>
                      <span>
                        {live.has(c.slug) ? <Link href={`/research/${c.slug}`}>{c.name}</Link> : c.name}{" "}
                        <span className={styles.ticker}>{c.ticker}</span>
                      </span>
                      <span className="small muted">{live.has(c.slug) ? "Published" : "Not yet published"}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </section>

        <section className="section" id="subscribe">
          <div className="wrap grid-2">
            <div>
              <p className="eyebrow">Subscribe</p>
              <h2 className="h2">Get each issue</h2>
              <p className="lede">An email when a company page changes. No schedule padding, no marketing.</p>
            </div>
            <SubscribeForm />
          </div>
        </section>

        <section className="section">
          <div className="wrap">
            <Disclosure updatedAt={updated} />
          </div>
        </section>
      </div>
    </>
  );
}
