import type { Metadata } from "next";
import { RobotScore } from "@/components/score/RobotScore";
import { FinancingSimulator } from "@/components/simulator/FinancingSimulator";
import { CtaBand } from "@/components/site/CtaBand";
import { PageHero } from "@/components/site/PageHero";
import { Status } from "@/components/site/Status";
import { Todo } from "@/components/site/Todo";
import { SCORE_METHOD } from "@/lib/score";

export const metadata: Metadata = {
  title: "Physical AI — munerate",
  description:
    "Credit ratings for robots: a 300 to 850 score from work records, risk priced by zone for insurance, advances against verified work, and a factory twin for industrial robots.",
};

export default function PhysicalAI() {
  return (
    <>
      <PageHero
        eyebrow="Asset class · Physical AI"
        title="A robot's work record is a credit file"
        lede="A robot that works leaves a record: what it did, where, and what went wrong. We turn that record into a score a lender can read and a risk an insurer can price."
      >
        <div className="btn-row">
          <Status kind="demo">Shown as a demo · Hong Kong, 12 Nov 2026</Status>
        </div>
      </PageHero>

      <div className="page-body">
        <section className="section" id="score">
          <div className="wrap">
            <div className="section__head">
              <p className="eyebrow">Robot credit rating</p>
              <h2 className="h2">300 to 850, from work records</h2>
              <p className="lede">
                Run a shift and watch the score move. Cause a collision, send the robot out of its zone, or let it
                finish cleanly. The run is simulated; the method is the one printed below it.
              </p>
            </div>
            <RobotScore />

            <div style={{ marginTop: "var(--space-12)" }}>
              <h3 className="h3">How the score is built</h3>
              <p className="small muted" style={{ maxWidth: "var(--measure)" }}>
                {SCORE_METHOD.summary} Awaiting <Todo id="score-method" />
              </p>
              <div className="table-scroll">
                <table className="kv">
                  <thead>
                    <tr>
                      <th scope="col">Input</th>
                      <th scope="col">Weight</th>
                      <th scope="col">What it measures</th>
                    </tr>
                  </thead>
                  <tbody>
                    {SCORE_METHOD.inputs.map((i) => (
                      <tr key={i.id}>
                        <th scope="row">{i.label}</th>
                        <td className="num">{Math.round(i.weight * 100)}%</td>
                        <td>{i.description}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </section>

        <section className="section">
          <div className="wrap">
            <div className="section__head">
              <p className="eyebrow">What the record is used for</p>
              <h2 className="h2">Insurance, advances and the factory floor</h2>
            </div>
            <ul className="grid-3" style={{ listStyle: "none", margin: 0, padding: 0 }}>
              <li className="card">
                <Status kind="development" />
                <h3 className="h3">Risk priced by zone</h3>
                <p>
                  Where a robot works changes what can go wrong. Insurance risk is priced by the zone the robot is in,
                  from its own position record.
                </p>
                <p className="small">
                  <Todo id="zone-pricing" />
                </p>
              </li>
              <li className="card">
                <Status kind="development" />
                <h3 className="h3">Advances against verified work</h3>
                <p>
                  Work a robot has verifiably done is a receivable. An advance can be made against it once the record
                  shows the work was completed.
                </p>
              </li>
              <li className="card">
                <Status kind="development" />
                <h3 className="h3">Factory twin for industrial robots</h3>
                <p>The same record for a production line: a twin of the factory that a financier can inspect.</p>
                <p className="small">
                  <Todo id="factory-twin" />
                </p>
              </li>
            </ul>
          </div>
        </section>

        <section className="section" id="demo">
          <div className="wrap">
            <div className="section__head">
              <p className="eyebrow">Demo</p>
              <h2 className="h2">Robots &amp; Beers, Hong Kong, 12 November 2026</h2>
              <p className="lede">
                We showed this working live on a robot at the Robots &amp; Beers meetup.
              </p>
            </div>
            <div className="notice">
              <p>
                <Status kind="demo" />
              </p>
              <p>
                <Todo id="demo-recording" />
              </p>
            </div>
          </div>
        </section>

        <section className="section" id="simulator">
          <div className="wrap">
            <div className="section__head">
              <p className="eyebrow">Financing simulator</p>
              <h2 className="h2">Enter a fleet, see the shape of a facility</h2>
              <p className="lede">
                Every number is yours to change. The output is arithmetic on your assumptions: not a quote, not an
                offer.
              </p>
            </div>
            <FinancingSimulator mode="robots" />
          </div>
        </section>

        <CtaBand
          title="Run a robot fleet or a factory?"
          text="Tell us what you operate. We will tell you what a lender or insurer would need to see from it."
          actions={[
            { href: "/access/owners", label: "Get your fleet financed", primary: true },
            { href: "/access/insurers", label: "Request the underwriting pack" },
          ]}
        />
      </div>
    </>
  );
}
