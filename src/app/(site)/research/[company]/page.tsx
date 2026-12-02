import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Cites } from "@/components/research/Cites";
import { Disclosure } from "@/components/research/Disclosure";
import styles from "@/components/research/research.module.css";
import { ScoreCard } from "@/components/research/ScoreCard";
import { PageHero } from "@/components/site/PageHero";
import { formatMetric } from "@/lib/research/diff";
import { formatDate } from "@/lib/research/disclosure";
import { publishedPage } from "@/lib/research/public";
import { METRIC_LABELS } from "@/lib/research/score";
import { METRIC_KEYS, type Statement } from "@/lib/research/types";
import { companyBySlug } from "@/lib/research/watchlist";

type Params = { params: Promise<{ company: string }> };

async function load(slug: string) {
  const company = companyBySlug(slug);
  if (!company) return null;
  const page = await publishedPage(slug).catch(() => null);
  return page ? { company, page } : null;
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const found = await load((await params).company);
  if (!found) return { title: "Not found — munerate" };
  return {
    title: `${found.company.name} — Compute Credit Watch`,
    description: `How ${found.company.name} finances its AI buildout: debt stack, maturities, customer concentration and depreciation assumptions, from public sources. Opinion, not advice.`,
  };
}

const TYPE_LABEL: Record<string, string> = {
  secured_term_loan: "Secured term loan",
  delayed_draw_term_loan: "Delayed-draw term loan",
  revolving_credit_facility: "Revolving credit facility",
  senior_notes: "Senior notes",
  convertible_notes: "Convertible notes",
  asset_backed: "Asset-backed",
  finance_lease: "Finance lease",
  vendor_financing: "Vendor financing",
  commercial_paper: "Commercial paper",
  other: "Other",
};

function Claims({ items, empty }: { items: Statement[]; empty: string }) {
  if (!items.length) return <p className="muted">{empty}</p>;
  return (
    <ul className={styles.claims}>
      {items.map((s, i) => (
        <li key={i}>
          {s.text}
          <Cites cites={s.cites} />
        </li>
      ))}
    </ul>
  );
}

export default async function CompanyPage({ params }: Params) {
  const found = await load((await params).company);
  if (!found) notFound(); // only approved pages exist publicly
  const { company, page } = found;
  const { data, score } = page;

  return (
    <>
      <PageHero eyebrow={`Compute Credit Watch · ${company.group}`} title={company.name}>
        <div className={styles.meta}>
          <span>{company.ticker}</span>
          <span>Figures as of {formatDate(Date.parse(data.asOf))}</span>
          <span>Last updated {formatDate(page.approvedAt)}</span>
        </div>
        <p className="small muted" style={{ marginTop: "var(--space-4)", maxWidth: "var(--measure)" }}>
          Opinion based on public information. Not investment, legal or tax advice; not an offer or solicitation; no
          recommendation to buy, sell or hold. Full disclosure at the foot of the page.
        </p>
      </PageHero>

      <div className="page-body">
        <section className="section">
          <div className="wrap">
            <div className="section__head" data-field-quiet>
              <p className="eyebrow">Summary</p>
              <h2 className="h2">How the buildout is financed</h2>
            </div>
            <Claims items={data.summary} empty="No summary published." />
          </div>
        </section>

        <section className="section">
          <div className="wrap">
            <div className="section__head" data-field-quiet>
              <p className="eyebrow">Score</p>
              <h2 className="h2">Munerate score and its inputs</h2>
            </div>
            <ScoreCard score={score} />
            <div className="table-scroll" style={{ marginTop: "var(--space-8)" }}>
              <table className="kv">
                <thead>
                  <tr>
                    <th scope="col">Input</th>
                    <th scope="col">Value</th>
                    <th scope="col">Source</th>
                  </tr>
                </thead>
                <tbody>
                  {METRIC_KEYS.map((k) => {
                    const m = data.metrics[k];
                    return (
                      <tr key={k}>
                        <th scope="row">{METRIC_LABELS[k].label}</th>
                        <td className="num">{formatMetric(m.value, METRIC_LABELS[k].unit)}</td>
                        <td>{m.cites.length ? <Cites cites={m.cites} /> : "—"}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </section>

        <section className="section">
          <div className="wrap">
            <div className="section__head" data-field-quiet>
              <p className="eyebrow">Debt stack</p>
              <h2 className="h2">What is owed, on what terms</h2>
            </div>
            {data.debt.length ? (
              <div className="table-scroll">
                <table className="kv">
                  <thead>
                    <tr>
                      <th scope="col">Instrument</th>
                      <th scope="col">Type</th>
                      <th scope="col">Principal</th>
                      <th scope="col">Rate</th>
                      <th scope="col">Maturity</th>
                      <th scope="col">Source</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.debt.map((d, i) => (
                      <tr key={i}>
                        <th scope="row">
                          {d.name}
                          {d.notes ? <div className="small muted">{d.notes}</div> : null}
                        </th>
                        <td>
                          {TYPE_LABEL[d.type]}
                          {d.secured == null ? "" : d.secured ? ", secured" : ", unsecured"}
                        </td>
                        <td className="num">{formatMetric(d.principalUsdM, "usdm")}</td>
                        <td>{d.rate ?? "Not stated"}</td>
                        <td className="num">{d.maturity ?? "Not stated"}</td>
                        <td>
                          <Cites cites={d.cites} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="muted">No instruments published.</p>
            )}
          </div>
        </section>

        <section className="section">
          <div className="wrap grid-2">
            <div>
              <p className="eyebrow">Maturities</p>
              <h2 className="h2">When it falls due</h2>
            </div>
            <Claims items={data.maturities} empty="Nothing published on maturities." />
          </div>
        </section>

        <section className="section">
          <div className="wrap grid-2">
            <div>
              <p className="eyebrow">Customers</p>
              <h2 className="h2">Concentration</h2>
            </div>
            <Claims items={data.concentration} empty="Nothing published on customer concentration." />
          </div>
        </section>

        <section className="section">
          <div className="wrap grid-2">
            <div>
              <p className="eyebrow">Depreciation</p>
              <h2 className="h2">How long the chips are assumed to last</h2>
            </div>
            <Claims items={data.depreciation} empty="Nothing published on depreciation assumptions." />
          </div>
        </section>

        <section className="section">
          <div className="wrap">
            <div className="section__head" data-field-quiet>
              <p className="eyebrow">Published ratings</p>
              <h2 className="h2">Beside the score</h2>
              <p className="lede">
                Ratings are shown as published, with their dates. They are on a different scale from the Munerate score
                and we do not convert one into the other.
              </p>
            </div>
            {data.ratings.length ? (
              <div className="table-scroll">
                <table className="kv">
                  <thead>
                    <tr>
                      <th scope="col">Agency</th>
                      <th scope="col">Rating</th>
                      <th scope="col">Outlook</th>
                      <th scope="col">What is rated</th>
                      <th scope="col">Date</th>
                      <th scope="col">Source</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.ratings.map((r, i) => (
                      <tr key={i}>
                        <th scope="row">{r.agency}</th>
                        <td>{r.rating}</td>
                        <td>{r.outlook ?? "—"}</td>
                        <td>{r.subject}</td>
                        <td className="num">{formatDate(Date.parse(r.date))}</td>
                        <td>
                          <Cites cites={r.cites} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="muted">No published rating found in the sources read.</p>
            )}
            <div style={{ marginTop: "var(--space-8)" }}>
              <Claims items={data.ratingsView} empty="" />
            </div>
            <p className="small" style={{ marginTop: "var(--space-8)" }}>
              <Link className="link" href="/research/method">
                How the score is computed
              </Link>
            </p>
          </div>
        </section>

        <section className="section">
          <div className="wrap">
            <Disclosure updatedAt={page.approvedAt} />
            <p className="small" style={{ marginTop: "var(--space-6)" }}>
              <Link className="link" href={`/research/corrections?page=${company.slug}`}>
                Report an error on this page
              </Link>
            </p>
          </div>
        </section>
      </div>
    </>
  );
}
