import Link from "next/link";
import { GuillocheField } from "@/components/GuillocheField";
import LiveNetwork from "@/components/live/LiveNetwork";
import { MoneyFlow } from "@/components/moneyflow/MoneyFlow";
import { LatestIssue } from "@/components/research/LatestIssue";
import { SubscribeForm } from "@/components/research/SubscribeForm";
import { AudienceRouter } from "@/components/site/AudienceRouter";
import { Status } from "@/components/site/Status";
import type { StatusKey } from "@/content/site";
import styles from "./home.module.css";

const CLASSES: Array<{ href: string; name: string; status: StatusKey; statusText: string; text: string }> = [
  {
    href: "/compute",
    name: "Compute",
    status: "discussion",
    statusText: "First financing in discussion",
    text: "GPU clusters and data centres. Shared telemetry, credit against contracted compute revenue, lease insurance, and placement with lenders and equity.",
  },
  {
    href: "/inference-pools",
    name: "Inference Pools",
    status: "alpha",
    statusText: "Open alpha · payouts not live",
    text: "PodTorrent, our open-source inference network. Supply first, then paid demand, then financing of the machines. No token. Paid in dollars.",
  },
  {
    href: "/physical-ai",
    name: "Physical AI",
    status: "demo",
    statusText: "Demo",
    text: "Robots. A 300 to 850 credit score from work records, risk priced by zone for insurance, advances against verified work, and a factory twin.",
  },
];

export default function Home() {
  return (
    <>
      {/* The full engraved sheet, its eye opened wide enough for the cover line. */}
      <GuillocheField config={{ clearing: { radius: [1.75, 0.92], thin: 0.88, push: 0.34 } }} />

      <section className={`wrap ${styles.cover}`}>
        <div className={styles.coverInner}>
          <p className="eyebrow">Finance for intelligence</p>
          <h1 className="display">AI pays for what it uses, breaks and borrows</h1>
          <p className="lede">
            Munerate is a financial rail for machines that work. We turn telemetry from GPUs, data centres and robots
            into data that lenders, insurers and investors can price, place the financing, and instruct settlement.
          </p>
          <p className={styles.for}>For private credit investors</p>
          <div className={styles.actions}>
            <Link className="btn btn--primary" href="/access/credit">
              Request deal access
            </Link>
            <a className="btn" href="#audiences">
              Other audiences
            </a>
          </div>
        </div>
        <div className={styles.coverFoot} aria-label="What Munerate is not">
          <span>Not a bank</span>
          <span>Not an insurer</span>
          <span>No token</span>
        </div>
      </section>

      <div className="page-body">
        <section className="section" id="how">
          <div className="wrap">
            <div className="section__head">
              <p className="eyebrow">What we do</p>
              <h2 className="h2">A machine that earns needs books a financier can read</h2>
            </div>
            <ol className={styles.verbs}>
              <li>
                <span className={styles.verb}>Verify</span>
                <p>
                  Machines report what they did. We turn that telemetry into a record a lender, insurer or investor
                  can price.
                </p>
              </li>
              <li>
                <span className={styles.verb}>Place</span>
                <p>We take the owner and the record to capital: lenders for credit, insurers for cover, investors for equity.</p>
              </li>
              <li>
                <span className={styles.verb}>Instruct</span>
                <p>As the machines work and get paid, we instruct settlement according to what the record shows.</p>
              </li>
            </ol>
            <ul className={styles.nots}>
              <li>We never lend</li>
              <li>We never insure</li>
              <li>We never own the machines</li>
              <li>The money sits with a third-party trustee</li>
            </ul>
          </div>
        </section>

        <section className="section" id="live">
          <div className="wrap">
            <div className="section__head">
              <p className="eyebrow">Live network</p>
              <h2 className="h2">Ask a question. Watch a machine do the work and the meter run.</h2>
              <p className="lede">
                This is the PodTorrent network as it is right now: a small number of independently owned machines, in
                open alpha. Your question is the traffic.
              </p>
            </div>
            <LiveNetwork />
          </div>
        </section>

        <section className="section" id="asset-classes">
          <div className="wrap">
            <div className="section__head">
              <p className="eyebrow">Three asset classes</p>
              <h2 className="h2">One method, three kinds of machine</h2>
            </div>
            <ul className="grid-3" style={{ listStyle: "none", margin: 0, padding: 0 }}>
              {CLASSES.map((c) => (
                <li key={c.href} style={{ display: "grid" }}>
                  <Link className="card" href={c.href}>
                    <div className={styles.classHead}>
                      <h3 className="h2">{c.name}</h3>
                    </div>
                    <Status kind={c.status}>{c.statusText}</Status>
                    <p>{c.text}</p>
                    <span className="card__more">{c.name} →</span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className="section" id="money">
          <div className="wrap">
            <div className={styles.money}>
              <div>
                <p className="eyebrow">How the money flows</p>
                <h2 className="h2">We instruct. We never hold.</h2>
                <p className="lede">
                  Capital goes to the owner. The customer pays into a collection account. A trustee holds it and pays
                  out. Munerate sits beside that path, not on it.
                </p>
                <div className="btn-row">
                  <Link className="btn" href="/how-the-money-flows">
                    Walk through it step by step
                  </Link>
                </div>
              </div>
              <MoneyFlow compact />
            </div>
          </div>
        </section>

        <section className="section" id="research">
          <div className="wrap">
            <div className={styles.research}>
              <div>
                <p className="eyebrow">Research · Compute Credit Watch</p>
                <h2 className="h2">How the AI buildout is being financed, read from the filings</h2>
                <p className="lede">
                  A recurring report on the debt behind listed neoclouds and hyperscalers. Public information only,
                  every claim cited. Opinion, not advice, and we say where our own interest lies.
                </p>
                <LatestIssue />
                <div className="btn-row">
                  <Link className="btn" href="/research">
                    About the research
                  </Link>
                </div>
              </div>
              <div>
                <SubscribeForm />
              </div>
            </div>
          </div>
        </section>

        <section className="section" id="audiences">
          <div className="wrap">
            <div className="section__head">
              <p className="eyebrow">Who are you?</p>
              <h2 className="h2">One action each</h2>
            </div>
            <AudienceRouter />
          </div>
        </section>
      </div>
    </>
  );
}
