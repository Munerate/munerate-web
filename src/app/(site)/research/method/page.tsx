import type { Metadata } from "next";
import Link from "next/link";
import { Disclosure } from "@/components/research/Disclosure";
import styles from "@/components/research/research.module.css";
import { PageHero } from "@/components/site/PageHero";
import { Status } from "@/components/site/Status";
import { Todo } from "@/components/site/Todo";
import { COMPONENTS, METHOD_VERSION, METRIC_LABELS, MIN_COVERAGE } from "@/lib/research/score";
import { METRIC_KEYS } from "@/lib/research/types";

export const metadata: Metadata = {
  title: "The Munerate score: full method — Compute Credit Watch",
  description: "Every input, formula, anchor and weight behind the Munerate score. Published in full.",
};

const UNIT = { usdm: "USD millions", pct: "Per cent", years: "Years" } as const;

export default function Method() {
  return (
    <>
      <PageHero
        eyebrow="Compute Credit Watch · Method"
        title="The Munerate score, in full"
        lede="Seven ratios from public filings, each mapped to a 0–100 sub-score and combined with fixed weights. This page is generated from the code that computes the score, so what you read here is what runs."
      >
        <p className="small muted" style={{ marginTop: "var(--space-6)" }}>
          <Status kind="draft">Method v{METHOD_VERSION}</Status>{" "}
          <span style={{ marginLeft: "var(--space-3)" }}>
            <Todo id="research-method" />
          </span>
        </p>
      </PageHero>

      <div className="page-body">
        <section className="section">
          <div className="wrap grid-2">
            <div>
              <p className="eyebrow">What it is and is not</p>
              <h2 className="h2">An opinion expressed as arithmetic</h2>
            </div>
            <div className="prose">
              <p>
                The score answers one narrow question: on the figures a company itself discloses, how much room is
                there between its obligations and its means of meeting them? Higher is more room.
              </p>
              <p>
                It is not a credit rating, and Munerate is not a credit rating agency. It is not a probability of
                default, a view on a share price, or a recommendation. It uses no private information and no
                forecasts. Two people with the same filings and this page should reach the same number.
              </p>
              <p>
                The anchors and weights below are judgements. They are ours, they are stated, and they are open to
                challenge through the <Link href="/research/corrections">corrections form</Link>. The method critiques
                assumptions, including the assumptions in published rating methods. It does not critique people.
              </p>
            </div>
          </div>
        </section>

        <section className="section">
          <div className="wrap">
            <div className="section__head">
              <p className="eyebrow">Step 1</p>
              <h2 className="h2">Ten inputs, read from public documents</h2>
              <p className="lede">
                Each input is taken from a filing or other public source and published with a link, the source&apos;s
                date and the passage it came from. If a figure is not disclosed it is recorded as not disclosed. It is
                never estimated.
              </p>
            </div>
            <div className="table-scroll">
              <table className="kv">
                <thead>
                  <tr>
                    <th scope="col">Input</th>
                    <th scope="col">Unit</th>
                  </tr>
                </thead>
                <tbody>
                  {METRIC_KEYS.map((k) => (
                    <tr key={k}>
                      <th scope="row">{METRIC_LABELS[k].label}</th>
                      <td>{UNIT[METRIC_LABELS[k].unit]}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="prose" style={{ marginTop: "var(--space-8)" }}>
              <p>
                EBITDA is operating income plus depreciation and amortisation as reported. A company&apos;s own adjusted
                figure is used only where nothing else is disclosed, and the page says so. Trailing twelve months means
                the four most recent reported quarters.
              </p>
            </div>
          </div>
        </section>

        <section className="section">
          <div className="wrap">
            <div className="section__head">
              <p className="eyebrow">Step 2</p>
              <h2 className="h2">Seven components</h2>
              <p className="lede">
                Each component is a ratio, mapped to a sub-score from 0 to 100 by straight lines between the anchor
                points shown. Beyond the first and last anchor the sub-score is held flat.
              </p>
            </div>
            <div className={styles.stack}>
              {COMPONENTS.map((c) => (
                <article key={c.key} className="card">
                  <p className="eyebrow" style={{ margin: 0 }}>
                    Weight {Math.round(c.weight * 100)}%
                  </p>
                  <h3 className="h3">{c.label}</h3>
                  <p>
                    <strong style={{ color: "var(--ink)", fontWeight: 500 }}>{c.inputLabel}</strong>: {c.formula}.
                  </p>
                  <div className="table-scroll">
                    <table className="kv">
                      <thead>
                        <tr>
                          <th scope="row">Ratio</th>
                          {c.curve.map(([x]) => (
                            <td key={x} className={styles.curve}>
                              {x}
                            </td>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        <tr>
                          <th scope="row">Sub-score</th>
                          {c.curve.map(([x, y]) => (
                            <td key={x} className={styles.curve}>
                              {y}
                            </td>
                          ))}
                        </tr>
                      </tbody>
                    </table>
                  </div>
                  <p>{c.rationale}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="section">
          <div className="wrap grid-2">
            <div>
              <p className="eyebrow">Step 3</p>
              <h2 className="h2">Combining them</h2>
            </div>
            <div className="prose">
              <p>
                The score is the weighted average of the sub-scores, rounded to a whole number from 0 to 100. The
                weights sum to 100%.
              </p>
              <p>
                If an input is not disclosed, the components that need it are left out and the remaining weights are
                scaled up to fill the gap. Each company page shows how much of the method&apos;s weight could be
                computed. Below {Math.round(MIN_COVERAGE * 100)}% there is no score at all: a thin score would look more
                certain than it is.
              </p>
              <p>Edge cases are fixed in advance:</p>
              <ul>
                <li>Net cash (cash above debt) takes the best leverage anchor.</li>
                <li>Debt with zero or negative EBITDA takes the worst leverage anchor.</li>
                <li>No interest expense takes the best interest-cover anchor.</li>
                <li>No debt maturing within 24 months takes the best maturity-wall anchor.</li>
              </ul>
              <p>
                The score is computed in code from the published inputs. The language model that helps read filings
                never computes it and is never shown it.
              </p>
            </div>
          </div>
        </section>

        <section className="section">
          <div className="wrap grid-2">
            <div>
              <p className="eyebrow">Step 4</p>
              <h2 className="h2">Beside published ratings</h2>
            </div>
            <div className="prose">
              <p>
                Where a rating agency has published a rating, the company page shows it with its date and a link, next
                to the score. The two are not on the same scale and we do not convert one into the other.
              </p>
              <p>
                Where they point in different directions, the page says which inputs drive the difference: usually the
                treatment of contracted revenue, of customer concentration, or of how long hardware is assumed to last.
                That comparison is about methods and assumptions, cited to the agency&apos;s own publication.
              </p>
            </div>
          </div>
        </section>

        <section className="section">
          <div className="wrap grid-2">
            <div>
              <p className="eyebrow">How a page is made</p>
              <h2 className="h2">Drafted by software, published by a person</h2>
            </div>
            <ol className="steps">
              <li>
                <div>
                  <h3 className="h3">New public information is found</h3>
                  <p>Filings from the SEC&apos;s EDGAR system, plus earnings materials, financing terms, rating actions and news.</p>
                </div>
              </li>
              <li>
                <div>
                  <h3 className="h3">A draft is extracted</h3>
                  <p>
                    A language model reads the documents and fills a fixed template. Every entry must carry a link, the
                    source&apos;s date and a word-for-word supporting passage.
                  </p>
                </div>
              </li>
              <li>
                <div>
                  <h3 className="h3">Rules are enforced in code</h3>
                  <p>
                    Anything without a sound citation is removed. So is any sentence that names an individual, makes a
                    recommendation or talks about returns. Quoted passages are checked against the source text.
                  </p>
                </div>
              </li>
              <li>
                <div>
                  <h3 className="h3">A person reviews it</h3>
                  <p>Nothing is published, and no email is sent, without a person approving that exact draft.</p>
                </div>
              </li>
            </ol>
          </div>
        </section>

        <section className="section">
          <div className="wrap grid-2">
            <div>
              <p className="eyebrow">Limits</p>
              <h2 className="h2">What the score cannot tell you</h2>
            </div>
            <div className="prose">
              <ul>
                <li>It sees only what is disclosed. Off-balance-sheet commitments and private arrangements are invisible to it unless a public document describes them.</li>
                <li>It is backward-looking. It uses reported periods, not forecasts.</li>
                <li>It treats very different businesses with one template. A diversified group and a single-purpose operator are scored on the same ratios.</li>
                <li>Extraction can be wrong. Filings are long, definitions differ between companies, and we may misread one. Each figure links to its source so that you can check.</li>
                <li>The weights and anchors are a first version and will change. Every change will be dated and described on this page.</li>
              </ul>
            </div>
          </div>
        </section>

        <section className="section">
          <div className="wrap">
            <Disclosure />
          </div>
        </section>
      </div>
    </>
  );
}
