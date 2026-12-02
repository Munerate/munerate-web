import type { Metadata } from "next";
import { MoneyFlow } from "@/components/moneyflow/MoneyFlow";
import { CtaBand } from "@/components/site/CtaBand";
import { PageHero } from "@/components/site/PageHero";
import { Todo } from "@/components/site/Todo";

export const metadata: Metadata = {
  title: "How the money flows — munerate",
  description:
    "Capital, owner, machines, customer, collection account, trustee. Munerate verifies, places and instructs, and never holds the money.",
};

const PARTIES: Array<[string, string]> = [
  ["Capital provider", "A lender or investor. Provides the capital and takes the credit risk. Decides with its own models."],
  ["Owner", "Owns and operates the machines. Receives the financing and owes the repayments."],
  ["Machines", "Do the work and report it. Their record is what the financing is sized and monitored against."],
  ["Customer", "Pays the owner for the work the machines do."],
  ["Collection account", "Where the customer's payments land. Not the owner's account and not Munerate's."],
  ["Trustee", "A third party that holds the collection account and pays out in the agreed order."],
  ["Munerate", "Verifies the machines' record, places the financing, and instructs settlement. Holds no money."],
];

export default function HowTheMoneyFlows() {
  return (
    <>
      <PageHero
        eyebrow="How the money flows"
        title="We instruct. We never hold."
        lede="Munerate is a rail, not a balance sheet. Capital goes from the people who provide it to the people who own machines, and repayments come back through an account a trustee controls. We sit beside that path, not on it."
      />

      <div className="page-body">
        <section className="section">
          <div className="wrap">
            <MoneyFlow />
          </div>
        </section>

        <section className="section">
          <div className="wrap">
            <div className="section__head">
              <p className="eyebrow">The parties</p>
              <h2 className="h2">Who does what</h2>
            </div>
            <div className="table-scroll">
              <table className="kv">
                <tbody>
                  {PARTIES.map(([who, what]) => (
                    <tr key={who}>
                      <th scope="row">{who}</th>
                      <td>{what}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="small muted" style={{ marginTop: "var(--space-6)" }}>
              How the trustee and collection account are arranged: <Todo id="trustee" />
            </p>
          </div>
        </section>

        <section className="section">
          <div className="wrap">
            <div className="grid-2">
              <div>
                <p className="eyebrow">What Munerate does</p>
                <ul className="prose">
                  <li>Verifies: reads the machines&apos; record and checks it.</li>
                  <li>Places: takes a qualifying owner to lenders, insurers and investors.</li>
                  <li>Instructs: tells the trustee what the record says is due, and to whom.</li>
                </ul>
              </div>
              <div>
                <p className="eyebrow">What Munerate does not do</p>
                <ul className="prose">
                  <li>It does not lend.</li>
                  <li>It does not insure.</li>
                  <li>It does not own the machines.</li>
                  <li>It does not hold the money.</li>
                </ul>
              </div>
            </div>
          </div>
        </section>

        <section className="section">
          <div className="wrap">
            <div className="section__head">
              <p className="eyebrow">Fees</p>
              <h2 className="h2">What Munerate is paid</h2>
            </div>
            <p>
              <Todo id="fees" />
            </p>
          </div>
        </section>

        <CtaBand
          title="Looking at this as a lender?"
          actions={[
            { href: "/access/credit", label: "Request deal access", primary: true },
            { href: "/access/briefing", label: "Request a briefing" },
          ]}
        />
      </div>
    </>
  );
}
