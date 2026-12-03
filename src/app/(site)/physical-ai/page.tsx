import type { Metadata } from "next";
import { RobotScore } from "@/components/score/RobotScore";
import { FinancingSimulator } from "@/components/simulator/FinancingSimulator";
import { CtaBand } from "@/components/site/CtaBand";
import { PageHero } from "@/components/site/PageHero";
import { Status } from "@/components/site/Status";
import { FactoryTwin } from "@/components/twin/FactoryTwin";
import { SCORE_METHOD } from "@/lib/score";
import { TWIN_METHOD } from "@/lib/twin";

export const metadata: Metadata = {
  title: "Physical AI — munerate",
  description:
    "Industrial robots as a financeable asset: a twin of the production line, a dollar value on every robot, financing against the line and an indicative insurance view.",
};

export default function PhysicalAI() {
  return (
    <>
      <PageHero
        scene="arm"
        sceneLabel="A six-axis industrial robot arm at work, drawn as an engraving"
        eyebrow="Asset class · Physical AI"
        title="A robot on the line is an asset you can finance"
        lede="An industrial robot leaves a record of every shift it works. We turn that record into a twin of the line, a dollar value on every robot, financing against it and an indicative insurance view."
      >
        <div className="btn-row">
          <Status kind="open">Now financing robot lines</Status>
        </div>
      </PageHero>

      <div className="page-body">
        <section className="section" id="twin">
          <div className="wrap">
            <div className="section__head" data-field-quiet>
              <p className="eyebrow">Factory twin</p>
              <h2 className="h2">
                A production line, with a dollar value on every robot
              </h2>
              <p className="lede">
                Pick a robot, play a shift, then make something go wrong. The line&apos;s
                value, the facility it supports and its indicative insurance all move with
                it. The line is an example; the method is the one printed below it.
              </p>
            </div>
            <FactoryTwin />

            <div style={{ marginTop: "var(--space-12)" }}>
              <h3 className="h3">How the figures are built</h3>
              <p className="small muted" style={{ maxWidth: "var(--measure)" }}>
                {TWIN_METHOD.summary}
              </p>
              <div className="table-scroll">
                <table className="kv">
                  <tbody>
                    {TWIN_METHOD.steps.map((step) => (
                      <tr key={step.id}>
                        <th scope="row">{step.label}</th>
                        <td>{step.description}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </section>

        <section className="section" id="score">
          <div className="wrap">
            <div className="section__head" data-field-quiet>
              <p className="eyebrow">Robot credit rating</p>
              <h2 className="h2">300 to 850, from work records</h2>
              <p className="lede">
                Run a shift and watch the score move. Cause a collision, send the robot
                out of its zone, or let it finish cleanly. The run is simulated; the
                method is the one printed below it.
              </p>
            </div>
            <RobotScore />

            <div style={{ marginTop: "var(--space-12)" }}>
              <h3 className="h3">How the score is built</h3>
              <p className="small muted" style={{ maxWidth: "var(--measure)" }}>
                {SCORE_METHOD.summary}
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
            <div className="section__head" data-field-quiet>
              <p className="eyebrow">What the record is used for</p>
              <h2 className="h2">Insurance by zone, advances against work</h2>
            </div>
            <ul className="grid-2" style={{ listStyle: "none", margin: 0, padding: 0 }}>
              <li className="card">
                <Status kind="development" />
                <h3 className="h3">Risk priced by zone</h3>
                <p>
                  Where a robot works changes what can go wrong. Insurance risk is priced
                  by the zone the robot is in, from its own position record.
                </p>
              </li>
              <li className="card">
                <Status kind="development" />
                <h3 className="h3">Advances against verified work</h3>
                <p>
                  Work a robot has verifiably done is a receivable. An advance can be made
                  against it once the record shows the work was completed.
                </p>
              </li>
            </ul>
          </div>
        </section>

        <section className="section" id="demo">
          <div className="wrap">
            <div className="section__head" data-field-quiet>
              <p className="eyebrow">Demo</p>
              <h2 className="h2">Robots &amp; Beers, Hong Kong, 12 November 2026</h2>
              <p className="lede">
                We showed this working live on a robot at the Robots &amp; Beers meetup.
              </p>
            </div>
          </div>
        </section>

        <section className="section" id="simulator">
          <div className="wrap">
            <div className="section__head" data-field-quiet>
              <p className="eyebrow">Financing simulator</p>
              <h2 className="h2">Enter your robots, see the shape of a facility</h2>
              <p className="lede">
                Every number is yours to change. The output is arithmetic on your
                assumptions: not a quote, not an offer.
              </p>
            </div>
            <FinancingSimulator mode="robots" />
          </div>
        </section>

        <CtaBand
          title="Run a production line or a robot fleet?"
          text="Tell us what you operate. We will tell you what a lender or insurer would need to see from it."
          actions={[
            { href: "/access/owners", label: "Get your line financed", primary: true },
            { href: "/access/insurers", label: "Request the underwriting pack" },
          ]}
        />
      </div>
    </>
  );
}
