import Link from "next/link";
import type { Metadata } from "next";
import { CtaBand } from "@/components/site/CtaBand";
import { PageHero } from "@/components/site/PageHero";
import { Status } from "@/components/site/Status";
import { FinancingSimulator } from "@/components/simulator/FinancingSimulator";

export const metadata: Metadata = {
  title: "Compute — munerate",
  description:
    "Financing and insurance for GPU clusters and data centres: shared telemetry, credit against contracted compute revenue, lease insurance, and placement with lenders and equity.",
};

const WORK = [
  {
    title: "Shared telemetry",
    text: "The facility reports from the machines themselves. The owner, the lender and the insurer read the same record, so nobody is pricing a spreadsheet somebody else prepared.",
  },
  {
    title: "Credit against contracted compute revenue",
    text: "Lending sized against revenue the facility has under contract, with the machines' own record showing whether that revenue is being delivered.",
  },
  {
    title: "Lease insurance",
    text: "Cover for the lease, underwritten on measured behaviour of the hardware instead of a description of it.",
  },
  {
    title: "Placement with lenders and equity",
    text: "We take a qualifying facility to capital: lenders for the debt, equity investors for the rest. The capital is theirs and the decision is theirs.",
  },
];

export default function Compute() {
  return (
    <>
      <PageHero
        scene="datahall"
        sceneLabel="A row of GPU racks receding down a data hall, drawn as an engraving"
        eyebrow="Asset class · Compute"
        title="Financing and insurance for GPU clusters and data centres"
        lede="A cluster is a machine that earns under contract and wears out on a schedule nobody agrees on. We make both visible to the people who finance and insure it."
      >
        <div className="btn-row">
          <Link className="btn btn--primary" href="/access/owners">
            Get your cluster financed
          </Link>
          <Status kind="open">Financing applications open</Status>
        </div>
      </PageHero>

      <div className="page-body">
        <section className="section">
          <div className="wrap">
            <div className="section__head" data-field-quiet>
              <p className="eyebrow">What the work covers</p>
              <h2 className="h2">Four things, one record underneath them</h2>
            </div>
            <ul className="grid-2" style={{ listStyle: "none", margin: 0, padding: 0 }}>
              {WORK.map((w) => (
                <li className="card" key={w.title}>
                  <h3 className="h3">{w.title}</h3>
                  <p>{w.text}</p>
                </li>
              ))}
            </ul>
            <p className="small muted" style={{ marginTop: "var(--space-8)", maxWidth: "var(--measure)" }}>
              Munerate does not lend, insure or own the machines. Lenders lend, insurers insure, and money moves through
              a collection account held by a third-party trustee.{" "}
              <Link className="link" href="/how-the-money-flows">
                How the money flows
              </Link>
              .
            </p>
          </div>
        </section>

        <section className="section">
          <div className="wrap">
            <div className="section__head" data-field-quiet>
              <p className="eyebrow">Financing is open</p>
              <h2 className="h2">Bring us your cluster. The test is the same for everyone.</h2>
            </div>
            <div className="prose">
              <p>
                We place capital with any facility that qualifies. Tell us what you run and what you need, and we
                will tell you where it stands: whether it can be placed and what a lender would need to see.
              </p>
              <p>
                Every financing is handled in confidence. We do not name a facility, a lender or anyone else involved
                unless every party agrees to it.
              </p>
              <p>
                <Link className="link" href="/access/owners">
                  Apply for financing →
                </Link>
              </p>
            </div>
          </div>
        </section>

        <section className="section" id="simulator">
          <div className="wrap">
            <div className="section__head" data-field-quiet>
              <p className="eyebrow">Financing simulator</p>
              <h2 className="h2">Enter a cluster, see the shape of a facility</h2>
              <p className="lede">
                Every number below is yours to change. The output is arithmetic on your assumptions: it is not a quote,
                an offer or a view on what a lender would agree to.
              </p>
            </div>
            <FinancingSimulator mode="compute" />
          </div>
        </section>

        <CtaBand
          title="Run a cluster or a data centre?"
          text="Tell us what you operate and what you need. We will tell you whether it can be placed and what a lender would need to see."
          actions={[
            { href: "/access/owners", label: "Get your cluster financed", primary: true },
            { href: "/access/credit", label: "Request deal access" },
            { href: "/access/insurers", label: "Request the underwriting pack" },
          ]}
        />
      </div>
    </>
  );
}
