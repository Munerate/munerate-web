import type { Metadata } from "next";
import { MachineStage, type MachineScene } from "@/components/machines/MachineStage";
import { CtaBand } from "@/components/site/CtaBand";
import { PageHero } from "@/components/site/PageHero";
import styles from "./history.module.css";

export const metadata: Metadata = {
  title: "Credit came first, insurance followed — munerate",
  description:
    "From the adventure capitalists at the dawn of probability to the machines that pay their own way: how credit, insurance and the pricing of risk came apart, and why they meet again in machines.",
};

const AGES: Array<{ year: string; title: string; text: string; scene: MachineScene; label: string }> = [
  {
    year: "Antiquity",
    title: "Credit with the risk built in",
    text: "In Babylon, a farmer could skip a year's interest if storms ruined the harvest. In Athens, sea loans were repaid only if the ship came home.",
    scene: "voyage",
    label: "A sailing ship riding lines of engraved waves",
  },
  {
    year: "1347",
    title: "Insurance breaks away",
    text: "In Genoa, a merchant insured a voyage to Majorca. Cover becomes a contract, priced on judgement, experience and faith.",
    scene: "ledger",
    label: "An open ledger whose pages turn",
  },
  {
    year: "1654–1693",
    title: "Risk becomes a science",
    text: "Pascal and Fermat solve a gambler's puzzle; Graunt and Halley turn death records into life tables. Risk can now be calculated, not guessed.",
    scene: "dice",
    label: "Two dice tumbling and settling",
  },
  {
    year: "1680s–",
    title: "The adventure capitalists",
    text: "In the City's coffee houses, adventurers back voyages and trade shares at Jonathan's. Underwriters insure them at Lloyd's.",
    scene: "exchange",
    label: "A ring of clockwork mechanisms ticking",
  },
];

export default function History() {
  return (
    <>
      <PageHero
        eyebrow="Historical context"
        title="Credit came first, insurance followed"
        lede="From the adventure capitalists at the dawn of probability to the machines that pay their own way."
        scene="voyage"
        sceneLabel="A sailing ship riding lines of engraved waves"
      />
      <div className="page-body">
        <section className="section">
          <div className="wrap">
            <ol className={`${styles.ages} on-field`} data-field-quiet>
              {AGES.map((a) => (
                <li key={a.year} className={styles.age}>
                  <span className={styles.ageYear}>{a.year}</span>
                  <div className={styles.ageBody}>
                    <h2>{a.title}</h2>
                    <p>{a.text}</p>
                  </div>
                  <MachineStage scene={a.scene} className={styles.ageArt} label={a.label} />
                </li>
              ))}
            </ol>
            <p className={`${styles.today} on-field`} data-field-quiet>
              Same split today: <b>capital</b> funds the fleet, <b>insurance</b> protects it, and <b>data</b> prices
              the risk.
            </p>
          </div>
        </section>
        <CtaBand
          title="The next instrument is for machines"
          actions={[
            { href: "/#problem", label: "The instrument timeline", primary: true },
            { href: "/how-the-money-flows", label: "How the money flows" },
          ]}
        />
      </div>
    </>
  );
}
