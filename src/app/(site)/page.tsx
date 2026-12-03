import Link from "next/link";
import { GuillocheField } from "@/components/GuillocheField";
import { Hero } from "@/components/Hero";
import LiveNetwork from "@/components/live/LiveNetwork";
import { MachineStage, type MachineScene } from "@/components/machines/MachineStage";
import { MoneyFlow } from "@/components/moneyflow/MoneyFlow";
import { LatestIssue } from "@/components/research/LatestIssue";
import { SubscribeForm } from "@/components/research/SubscribeForm";
import { AudienceRouter } from "@/components/site/AudienceRouter";
import { CoverLine } from "@/components/site/CoverLine";
import { Status } from "@/components/site/Status";
import { ThemeToggle } from "@/components/ThemeToggle";
import type { StatusKey } from "@/content/site";
import styles from "./home.module.css";

/** Founder deck, slide 2: every new productive asset needed its own instrument. */
const INSTRUMENTS: Array<{
  year: string;
  asset: string;
  instrument: string;
  scene: MachineScene;
  label: string;
  open?: boolean;
}> = [
    {
      year: "1688",
      asset: "Ships",
      instrument: "Marine insurance",
      scene: "voyage",
      label: "A sailing ship riding lines of engraved waves",
    },
    {
      year: "1840s",
      asset: "Railways",
      instrument: "The railway bond",
      scene: "locomotive",
      label: "A steam locomotive running on engraved rails",
    },
    {
      year: "1930s",
      asset: "Homes",
      instrument: "The long mortgage",
      scene: "house",
      label: "A house with smoke rising from its chimney",
    },
    {
      year: "1970s",
      asset: "Aircraft",
      instrument: "The operating lease",
      scene: "aircraft",
      label: "A jet airliner in flight",
    },
    {
      year: "2020s",
      asset: "Robots",
      instrument: "Not yet issued",
      scene: "humanoid",
      label: "A humanoid robot walking",
      open: true,
    },
  ];

const GAPS = [
  {
    title: "No price for the risk",
    text: "Insurers are still building the data to price how these machines fail, so cover is scarce, costly, or leans on a subsidy.",
  },
  {
    title: "No capital for fleets",
    text: "Operators pay for robots up front and earn it back over years, which is why China now promotes leasing to cut the upfront cost.",
  },
  {
    title: "No instrument yet",
    text: "Subsidies are starting deployment in China. No market instrument yet insures and finances a robot wherever it is sent.",
  },
];

const STEPS = [
  {
    name: "Capture",
    text: "Read the machines and their records. Live data: where they are, their tasks, what they produce. Records: accounts, invoices, contracts, floor plans.",
  },
  {
    name: "Attest",
    text: "Sign the record where it is made. Each machine's activity log is signed at source, and every job it serves carries a receipt signed by both sides.",
  },
  {
    name: "Price",
    text: "Turn verified work into the measures finance uses: exposure by zone for insurance, dollar productivity and repayment capacity for credit.",
  },
  {
    name: "Structure",
    text: "Package it as an instrument: a usage-priced policy, a credit line the machine repays by working, a deal a private credit investor can bid on.",
  },
];

const NOW = [
  {
    figure: "5M+",
    unit: "industrial robots at work today",
    title: "Machines are already at work",
    text: "Five million industrial robots now work in factories worldwide, more than double the number seven years ago. Each one is an asset somebody had to finance and insure.",
    source: "International Federation of Robotics, World Robotics 2026",
  },
  {
    figure: "464%",
    unit: "growth in local AI models",
    title: "AI is leaving the data centre",
    text: "Models packaged to run on your own hardware grew 464% in seven months, over twenty times faster than models overall. What once needed a data centre can now run on consumer machines.",
    source: "Hugging Face, State of Open Models, Summer 2026",
  },
  {
    figure: "$4.1T",
    unit: "of AI debt expected by 2030",
    title: "Capital is looking for assets it can measure",
    text: "JPMorgan expects $4.1T of a $5.5T AI build-out to be debt-driven by 2030. Over the same years private credit is set to double from $2T towards $4T.",
    source:
      "JPMorgan estimate reported by Fortune, June 2026; Moody's Private Credit Outlook 2026",
  },
];

const AHEAD = [
  {
    figure: "$100k",
    text: "saved a year per customer when humanoids work several shifts",
    source: "JPMorgan, reported by Reuters, November 2026",
  },
  {
    figure: "6.5M",
    text: "humanoids shipping a year by 2035",
    source: "Goldman Sachs Physical AI report, September 2026",
  },
  {
    figure: "1 billion",
    text: "humanoids in service by 2050",
    source: "Morgan Stanley Research, May 2025",
  },
];

const CLASSES: Array<{
  href: string;
  no: string;
  name: string;
  status: StatusKey;
  statusText: string;
  text: string;
  scene: "datahall" | "rack" | "arm";
  label: string;
}> = [
    {
      href: "/compute",
      no: "I",
      name: "Compute",
      status: "open",
      statusText: "Financing applications open",
      text: "GPU clusters and data centres. Shared telemetry, credit against contracted compute revenue, lease insurance, and placement with lenders and equity.",
      scene: "datahall",
      label: "A row of GPU racks in a data hall, drawn as an engraving",
    },
    {
      href: "/inference-pools",
      no: "II",
      name: "Inference Pools",
      status: "open",
      statusText: "Connect your machine now",
      text: "PodTorrent, our open-source inference network. Supply first, then paid demand, then financing of the machines. No token. Paid in dollars.",
      scene: "rack",
      label: "A GPU server rack with its sleds and fans, drawn as an engraving",
    },
    {
      href: "/physical-ai",
      no: "III",
      name: "Physical AI",
      status: "open",
      statusText: "Now financing robot lines",
      text: "Industrial robots. A twin of the production line, a dollar value on every robot, financing against the line, and an indicative insurance view.",
      scene: "arm",
      label: "A six-axis industrial robot arm at work, drawn as an engraving",
    },
  ];

export default function Home() {
  return (
    <>
      <GuillocheField />

      {/* Cover — the landing as it was: the wordmark inside the engraving. */}
      <section className="landing cover" data-field-pose="cover">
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
        {/* The cover line, beside the Vitruvian figure. */}
        <section className="plate-section" id="begin" data-field-pose="right">
          <div className="wrap">
            <div className="plate-section__grid">
              <div
                className={`plate-section__text on-field ${styles.plateOne}`}
                data-field-quiet
              >
                <p className="kicker">
                  <b>Finance for intelligence</b>
                </p>
                <CoverLine />
                <div className={styles.slip}>
                  <p className="lede">
                    Munerate is a financial rail for machines that work. We turn telemetry
                    from GPUs, data centres and robots into data that lenders, insurers
                    and investors can price, place the financing, and instruct settlement.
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
              <div className="plate-section__art" data-field-quiet>
                <MachineStage
                  scene="vitruvian"
                  className={styles.vitruvian}
                  label="A slender robot figure in two poses inside a circle and a square, after Leonardo's Vitruvian Man"
                  interactive
                />
              </div>
            </div>
          </div>
        </section>

        {/* The problem, and the pattern it belongs to. */}
        <section className="plate-section" id="problem" data-field-pose="low">
          <div className="wrap">
            <div className="on-field" data-field-quiet style={{ maxWidth: "54rem" }}>
              <p className="kicker">
                <b>The problem</b>
              </p>
              <h2 className="banner">
                The robots are coming. The world can&apos;t afford them yet.
              </h2>
              <p className="lede" style={{ color: "var(--ink)" }}>
                In China, robots already deliver takeaway to hotel rooms. Rolling them out
                everywhere else is a question of money, not technology.
              </p>
            </div>
            <ul className={`${styles.gaps} on-field`} data-field-quiet>
              {GAPS.map((g) => (
                <li key={g.title}>
                  <h3>{g.title}</h3>
                  <p>{g.text}</p>
                </li>
              ))}
            </ul>

            <p className={`${styles.thesis} on-field`} data-field-quiet>
              Every new kind of productive asset needed a new financial instrument before
              the world could afford it.
            </p>
            <ol className={styles.timeline}>
              {INSTRUMENTS.map((i) => (
                <li key={i.year} className={i.open ? styles.timelineOpen : undefined}>
                  <MachineStage
                    scene={i.scene}
                    className={styles.timelineArt}
                    label={i.label}
                  />
                  <div className="on-field" data-field-quiet>
                    <span className={styles.timelineYear}>{i.year}</span>
                    <span className={styles.timelineAsset}>{i.asset}</span>
                    <span className={styles.timelineInstrument}>{i.instrument}</span>
                  </div>
                </li>
              ))}
            </ol>
            <p className="small on-field" style={{ marginTop: "var(--space-8)" }}>
              <Link className="link" href="/history">
                The longer history: credit came first, insurance followed →
              </Link>
            </p>
            <p className={`${styles.sources} on-field`}>
              Sources: China Daily, “Insured robots becoming irreversible wave”, 7 October
              2026. China Economic Net on robot rentals, reported in The Nation, 26 August
              2026. China Daily, “Hong Kong launches embodied AI hub to drive robotics
              application”, 15 October 2026.
            </p>
          </div>
        </section>

        {/* The solution: raw telemetry in, a financial instrument out. */}
        <section className="plate-section" id="how" data-field-pose="high">
          <div className="wrap">
            <div className="on-field" data-field-quiet style={{ maxWidth: "54rem" }}>
              <p className="kicker">
                <b>What we do</b>
              </p>
              <h2 className="banner">
                We turn machine work into an instrument capital can hold.
              </h2>
            </div>
            <div className={styles.weaveLabels} aria-hidden="true">
              <span>Raw telemetry</span>
              <span>Financial instrument</span>
            </div>
            <MachineStage
              scene="weave"
              className={styles.weave}
              label="A tangle of lines entering from the left and becoming a regular woven lattice on the right"
            />
            <ol className={`${styles.steps} on-field`} data-field-quiet>
              {STEPS.map((step, n) => (
                <li key={step.name}>
                  <span className={styles.verbNo}>{n + 1}</span>
                  <span className={styles.step}>{step.name}</span>
                  <p>{step.text}</p>
                </li>
              ))}
            </ol>
            <ul className={`${styles.nots} on-field`}>
              <li>We never lend</li>
              <li>We never insure</li>
              <li>We never own the machines</li>
              <li>The money sits with a third-party trustee</li>
            </ul>
            <MachineStage
              scene="parade"
              className={styles.parade}
              label="A parade of machines: a humanoid, a quadruped, drones, a tug and GPU racks"
            />
          </div>
        </section>

        {/* Why now. */}
        <section className="plate-section" id="why-now" data-field-pose="left">
          <div className="wrap">
            <div className="on-field" data-field-quiet style={{ maxWidth: "46rem" }}>
              <p className="kicker">
                <b>Why now</b>
              </p>
              <h2 className="banner">Three things are now true at once.</h2>
            </div>
            <ul className={`${styles.stats} on-field`} data-field-quiet>
              {NOW.map((n) => (
                <li key={n.figure}>
                  <span className={styles.figure}>{n.figure}</span>
                  <span className={styles.unit}>{n.unit}</span>
                  <h3>{n.title}</h3>
                  <p>{n.text}</p>
                  <p className={styles.source}>{n.source}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* the network, live. */}
        <section className="plate-section" id="live" data-field-pose="split">
          <div className="wrap">
            <div
              className="on-field"
              data-field-quiet
              style={{ maxWidth: "50rem", marginBottom: "var(--space-8)" }}
            >
              <p className="kicker">
                <b>Live network</b>
              </p>
              <h2 className="banner">
                Ask a question. Watch a machine do the work and the meter run.
              </h2>
              <p className="lede" style={{ color: "var(--ink)" }}>
                This is the PodTorrent network as it is right now: independently owned
                machines, answering live. Your question is the traffic.
              </p>
            </div>
            <LiveNetwork />
          </div>
        </section>

        {/* the three asset classes. */}
        <section className="plate-section" id="asset-classes" data-field-pose="left">
          <div className="wrap">
            <div className="on-field" data-field-quiet style={{ maxWidth: "46rem" }}>
              <p className="kicker">
                <b>Three asset classes</b>
              </p>
              <h2 className="banner">One method, three kinds of machine</h2>
            </div>
            <ul className={styles.classes}>
              {CLASSES.map((c) => (
                <li key={c.href}>
                  <Link className={styles.class} href={c.href}>
                    <MachineStage
                      scene={c.scene}
                      className={styles.classStage}
                      label={c.label}
                    />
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

        {/* how the credit flows. */}
        <section className="plate-section" id="money" data-field-pose="high">
          <div className="wrap" style={{ position: "relative", zIndex: 2 }}>
            <div className={styles.money}>
              <div className="on-field" data-field-quiet>
                <p className="kicker">
                  <b>Flow of funds</b>
                </p>
                <h2 className="banner">We instruct. We never hold.</h2>
                <p className="lede" style={{ color: "var(--ink)" }}>
                  Capital goes to the owner. The customer pays into a collection account.
                  A trustee holds it and pays out. Munerate sits beside that path, not on
                  it.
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
          <MachineStage
            scene="convoy"
            className={styles.frieze}
            label="A column of autonomous haulers moving along a road"
          />
        </section>

        {/* research. */}
        <section className="plate-section" id="research" data-field-pose="calm">
          <div className="wrap" style={{ position: "relative", zIndex: 2 }}>
            <div className={styles.research}>
              <div className="on-field" data-field-quiet>
                <p className="kicker">
                  <b>Compute Credit Watch</b>
                </p>
                <h2 className="banner banner--sm">
                  How the AI buildout is being financed, read from the filings
                </h2>
                <p className="lede" style={{ color: "var(--ink)" }}>
                  The debt behind listed neoclouds and hyperscalers. Public information
                  only, every claim cited. Opinion, not advice, and we say where our own
                  interest lies.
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
          <MachineStage
            scene="city"
            className={styles.frieze}
            label="A machine-age skyline with an airship drifting over it"
          />
        </section>

        {/* What comes next. */}
        <section className="plate-section" id="vision" data-field-pose="right">
          <div className="wrap">
            <div className="on-field" data-field-quiet style={{ maxWidth: "52rem" }}>
              <p className="kicker">
                <b>Vision</b>
              </p>
              <h2 className="banner">
                Physical AI&apos;s “ChatGPT moment” will arrive before the end of the
                2020s.
              </h2>
            </div>
            <ul className={`${styles.ahead} on-field`} data-field-quiet>
              {AHEAD.map((a) => (
                <li key={a.figure}>
                  <span className={styles.figure}>{a.figure}</span>
                  <p>{a.text}</p>
                  <p className={styles.source}>{a.source}</p>
                </li>
              ))}
            </ul>
            <p className={`${styles.thesis} on-field`} data-field-quiet>
              Every one of those machines will need paying, insuring and financing. The
              rail will already be running.
            </p>
            <p className={`${styles.latin} on-field`}>
              <b>munerare</b>, Latin: to reward.
            </p>
          </div>
        </section>

        {/* the doors. */}
        <section className="plate-section" id="audiences" data-field-pose="quiet">
          <div className="wrap">
            <div
              className="on-field"
              data-field-quiet
              style={{ maxWidth: "40rem", marginBottom: "var(--space-12)" }}
            >
              <p className="kicker">
                <b>Who are you?</b>
              </p>
              <h2 className="banner">One door each</h2>
            </div>
            <AudienceRouter />
          </div>
          <MachineStage
            scene="works"
            className={styles.frieze}
            label="A line of robot arms working along a conveyor"
          />
        </section>
      </div>
    </>
  );
}
