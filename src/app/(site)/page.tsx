import Link from "next/link";
import { GuillocheField } from "@/components/GuillocheField";
import { Hero } from "@/components/Hero";
import LiveNetwork from "@/components/live/LiveNetwork";
import { MachineStage } from "@/components/machines/MachineStage";
import { Mark } from "@/components/Mark";
import { MoneyFlow } from "@/components/moneyflow/MoneyFlow";
import { Plate, type PlateName } from "@/components/plates/Plate";
import { LatestIssue } from "@/components/research/LatestIssue";
import { SubscribeForm } from "@/components/research/SubscribeForm";
import { AudienceRouter } from "@/components/site/AudienceRouter";
import { Status } from "@/components/site/Status";
import { ThemeToggle } from "@/components/ThemeToggle";
import type { StatusKey } from "@/content/site";
import styles from "./home.module.css";

const AGES: Array<{ year: string; title: string; text: string; plate: PlateName }> = [
  {
    year: "Antiquity",
    title: "Credit with the risk built in",
    text: "In Babylon, a farmer could skip a year's interest if storms ruined the harvest. In Athens, sea loans were repaid only if the ship came home.",
    plate: "ziggurat",
  },
  {
    year: "1347",
    title: "Insurance breaks away",
    text: "In Genoa, a merchant insured a voyage to Majorca. Cover becomes a contract, priced on judgement, experience and faith.",
    plate: "genoa",
  },
  {
    year: "1654–1693",
    title: "Risk becomes a science",
    text: "Pascal and Fermat solve a gambler's puzzle; Graunt and Halley turn death records into life tables. Risk can now be calculated, not guessed.",
    plate: "dice",
  },
  {
    year: "1680s–",
    title: "The adventure capitalists",
    text: "In the City's coffee houses, adventurers back voyages and trade shares at Jonathan's. Underwriters insure them at Lloyd's.",
    plate: "exchange",
  },
];

const CLASSES: Array<{
  href: string;
  no: string;
  name: string;
  status: StatusKey;
  statusText: string;
  text: string;
  scene: "datahall" | "rack" | "fleet";
  label: string;
}> = [
  {
    href: "/compute",
    no: "I",
    name: "Compute",
    status: "discussion",
    statusText: "First financing in discussion",
    text: "GPU clusters and data centres. Shared telemetry, credit against contracted compute revenue, lease insurance, and placement with lenders and equity.",
    scene: "datahall",
    label: "A row of GPU racks in a data hall, drawn as an engraving",
  },
  {
    href: "/inference-pools",
    no: "II",
    name: "Inference Pools",
    status: "alpha",
    statusText: "Open alpha",
    text: "PodTorrent, our open-source inference network. Supply first, then paid demand, then financing of the machines. No token. Paid in dollars.",
    scene: "rack",
    label: "A GPU server rack with its sleds and fans, drawn as an engraving",
  },
  {
    href: "/physical-ai",
    no: "III",
    name: "Physical AI",
    status: "demo",
    statusText: "Demo",
    text: "Robots. A 300 to 850 credit score from work records, risk priced by zone for insurance, advances against verified work, and a factory twin.",
    scene: "fleet",
    label: "A humanoid, a quadruped, robot arms and drones, drawn as an engraving",
  },
];

export default function Home() {
  return (
    <>
      <GuillocheField />

      {/* Cover — the landing as it was: the wordmark inside the engraving. */}
      <section className="landing cover" data-field-pose="cover">
        <div className={styles.coverTop}>
          <span>munerate</span>
          <Mark className={styles.coverMark} />
          <span>AI&apos;s Financial Core</span>
        </div>
        <Hero href="#begin" />
        <div className={styles.coverBottom}>
          <span>© {new Date().getFullYear()} munerate</span>
          <ThemeToggle />
          <a className={styles.enter} href="#begin">
            Enter
          </a>
        </div>
      </section>

      <div className="page-body">
        {/* Plate I — the cover line under the colossus. */}
        <section className="plate-section" id="begin" data-field-pose="right">
          <Plate name="colossus" className={styles.colossus} sunburst />
          <Plate name="rocket" className={styles.rocket} />
          <div className="wrap" style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr)" }}>
            <div className={`plate-section__text on-field ${styles.plateOne}`} data-field-quiet>
              <p className="kicker">
                Plate I <b>Finance for intelligence</b>
              </p>
              <h1 className="banner banner--xl">
                <span>AI pays for what it uses, breaks and borrows</span>
              </h1>
              <div className={styles.slip}>
                <p className="lede">
                  Munerate is a financial rail for machines that work. We turn telemetry from GPUs, data centres and
                  robots into data that lenders, insurers and investors can price, place the financing, and instruct
                  settlement.
                </p>
                <p className={styles.for}>For private credit investors</p>
                <div className="btn-row" style={{ marginTop: "var(--space-4)" }}>
                  <Link className="btn btn--primary" href="/access/credit">
                    Request deal access
                  </Link>
                  <a className="btn" href="#audiences">
                    Other audiences
                  </a>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Plate II — where this comes from. */}
        <section className="plate-section" id="history" data-field-pose="low">
          <Plate name="pascal" className={styles.pascal} tone="soft" />
          <div className="wrap">
            <div className="on-field" data-field-quiet style={{ maxWidth: "50rem", position: "relative", zIndex: 2 }}>
              <p className="kicker">
                Plate II <b>Historical context</b>
              </p>
              <h2 className="banner">
                <span>Credit came first, insurance followed</span>
              </h2>
              <p className="lede" style={{ color: "var(--ink)" }}>
                From the adventure capitalists at the dawn of probability to the machines that pay their own way.
              </p>
            </div>
            <ol className={styles.ages}>
              {AGES.map((a) => (
                <li key={a.year} className={styles.age}>
                  <span className={styles.ageYear}>{a.year}</span>
                  <div className={styles.ageBody}>
                    <h3>{a.title}</h3>
                    <p>{a.text}</p>
                  </div>
                  <div className={styles.ageArt}>
                    <Plate name={a.plate} />
                  </div>
                </li>
              ))}
            </ol>
            <p className={styles.today}>
              Same split today: <b>capital</b> funds the fleet, <b>insurance</b> protects it, and <b>data</b> prices
              the risk.
            </p>
          </div>
        </section>

        {/* Plate III — what Munerate does, under a parade of machines. */}
        <section className="plate-section" id="how" data-field-pose="high">
          <div className="wrap">
            <div className="on-field" data-field-quiet style={{ maxWidth: "52rem" }}>
              <p className="kicker">
                Plate III <b>What we do</b>
              </p>
              <h2 className="banner">
                <span>A machine that earns needs books a financier can read</span>
              </h2>
            </div>
            <MachineStage
              scene="parade"
              className={styles.parade}
              label="A parade of machines: robot arms, a humanoid, a quadruped, drones, a tug and GPU racks, drawn as an engraving"
            />
            <ol className={`${styles.verbs} on-field`} data-field-quiet>
              <li>
                <span className={styles.verbNo}>01</span>
                <span className={styles.verb}>Verify</span>
                <p>
                  Machines report what they did. We turn that telemetry into a record a lender, insurer or investor
                  can price.
                </p>
              </li>
              <li>
                <span className={styles.verbNo}>02</span>
                <span className={styles.verb}>Place</span>
                <p>
                  We take the owner and the record to capital: lenders for credit, insurers for cover, investors for
                  equity.
                </p>
              </li>
              <li>
                <span className={styles.verbNo}>03</span>
                <span className={styles.verb}>Instruct</span>
                <p>As the machines work and get paid, we instruct settlement according to what the record shows.</p>
              </li>
            </ol>
            <ul className={`${styles.nots} on-field`}>
              <li>We never lend</li>
              <li>We never insure</li>
              <li>We never own the machines</li>
              <li>The money sits with a third-party trustee</li>
            </ul>
          </div>
        </section>

        {/* Plate IV — the network, live. */}
        <section className="plate-section" id="live" data-field-pose="split">
          <div className="wrap">
            <div className="on-field" data-field-quiet style={{ maxWidth: "50rem", marginBottom: "var(--space-8)" }}>
              <p className="kicker">
                Plate IV <b>Live network</b>
              </p>
              <h2 className="banner">
                <span>Ask a question. Watch a machine do the work and the meter run.</span>
              </h2>
              <p className="lede" style={{ color: "var(--ink)" }}>
                This is the PodTorrent network as it is right now: independently owned machines, in open alpha. Your
                question is the traffic.
              </p>
            </div>
            <LiveNetwork />
          </div>
        </section>

        {/* Plate V — the three asset classes. */}
        <section className="plate-section" id="asset-classes" data-field-pose="left">
          <div className="wrap">
            <div className="on-field" data-field-quiet style={{ maxWidth: "46rem" }}>
              <p className="kicker">
                Plate V <b>Three asset classes</b>
              </p>
              <h2 className="banner">
                <span>One method, three kinds of machine</span>
              </h2>
            </div>
            <ul className={styles.classes}>
              {CLASSES.map((c) => (
                <li key={c.href}>
                  <Link className={styles.class} href={c.href}>
                    <MachineStage scene={c.scene} className={styles.classStage} label={c.label} />
                    <div className={styles.classBody}>
                      <span className={styles.classNo}>Class {c.no}</span>
                      <h3 className="h2">{c.name}</h3>
                      <Status kind={c.status}>{c.statusText}</Status>
                      <p>{c.text}</p>
                      <span className="card__more">{c.name} →</span>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* Plate VI — how the credit flows. */}
        <section className="plate-section" id="money" data-field-pose="high">
          <Plate name="herald" className={styles.herald} tone="soft" />
          <div className="wrap" style={{ position: "relative", zIndex: 2 }}>
            <div className={styles.money}>
              <div className="on-field" data-field-quiet>
                <p className="kicker">
                  Plate VI <b>Flow of funds</b>
                </p>
                <h2 className="banner">
                  <span>We instruct. We never hold.</span>
                </h2>
                <p className="lede" style={{ color: "var(--ink)" }}>
                  Capital goes to the owner. The customer pays into a collection account. A trustee holds it and pays
                  out. Munerate sits beside that path, not on it.
                </p>
                <div className="btn-row">
                  <Link className="btn btn--primary" href="/how-the-money-flows">
                    Walk through it step by step
                  </Link>
                </div>
              </div>
              <div className="frame" style={{ padding: "var(--space-6)" }}>
                <MoneyFlow compact />
              </div>
            </div>
          </div>
          <div className="frieze" style={{ marginTop: "var(--space-16)" }}>
            <Plate name="convoy" className={styles.convoy} />
            <Plate name="foundry" className={styles.foundry} />
          </div>
        </section>

        {/* Plate VII — research. */}
        <section className="plate-section" id="research" data-field-pose="calm">
          <Plate name="watchers" className={styles.watchers} />
          <Plate name="skyline" className={styles.skyline} tone="soft" />
          <div className="wrap" style={{ position: "relative", zIndex: 2 }}>
            <div className={styles.research}>
              <div className="on-field" data-field-quiet>
                <p className="kicker">
                  Plate VII <b>Compute Credit Watch</b>
                </p>
                <h2 className="banner banner--sm">
                  <span>How the AI buildout is being financed, read from the filings</span>
                </h2>
                <p className="lede" style={{ color: "var(--ink)" }}>
                  The debt behind listed neoclouds and hyperscalers. Public information only, every claim cited.
                  Opinion, not advice, and we say where our own interest lies.
                </p>
                <LatestIssue />
                <div className="btn-row">
                  <Link className="btn" href="/research">
                    About the research
                  </Link>
                </div>
              </div>
              <div className="sheet">
                <SubscribeForm />
              </div>
            </div>
          </div>
        </section>

        {/* Plate VIII — the doors. */}
        <section className="plate-section" id="audiences" data-field-pose="quiet">
          <div className="wrap">
            <div className="on-field" data-field-quiet style={{ maxWidth: "40rem", marginBottom: "var(--space-12)" }}>
              <p className="kicker">
                Plate VIII <b>Who are you?</b>
              </p>
              <h2 className="banner">
                <span>One door each</span>
              </h2>
            </div>
            <AudienceRouter />
          </div>
          <div className="frieze" style={{ marginTop: "var(--space-16)" }}>
            <Plate name="works" className={styles.works} />
            <Plate name="arms" className={styles.arms} />
          </div>
        </section>
      </div>
    </>
  );
}
