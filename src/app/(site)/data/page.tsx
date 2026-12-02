import Link from "next/link";
import type { Metadata } from "next";
import { CtaBand } from "@/components/site/CtaBand";
import { PageHero } from "@/components/site/PageHero";
import { Status } from "@/components/site/Status";
import { Todo } from "@/components/site/Todo";

export const metadata: Metadata = {
  title: "Data — munerate",
  description:
    "What telemetry Munerate collects from machines, who sees what, and how it becomes something an underwriter can price.",
};

export default function Data() {
  return (
    <>
      <PageHero
        eyebrow="Data"
        title="From a machine's log to a number an underwriter can use"
        lede="The product is the record. This page says what goes into it, who can read which part, and what happens to it on the way to a credit or insurance decision."
      />

      <div className="page-body">
        <section className="section">
          <div className="wrap">
            <div className="section__head">
              <p className="eyebrow">What we collect</p>
              <h2 className="h2">Measurements of work, not the work itself</h2>
              <p className="lede">
                We record that a machine worked, how much, when, and what it cost. We do not record what it was working
                on.
              </p>
            </div>
            <div className="table-scroll">
              <table className="kv">
                <thead>
                  <tr>
                    <th scope="col">Asset class</th>
                    <th scope="col">What is recorded</th>
                    <th scope="col">Status</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <th scope="row">Inference Pools</th>
                    <td>
                      Per request: token counts, timings and cost in US dollars. Per machine: whether it is connected,
                      the models it serves and the price it sets. Prompt and response content is not stored.
                    </td>
                    <td>
                      <Status kind="alpha" />
                    </td>
                  </tr>
                  <tr>
                    <th scope="row">Physical AI</th>
                    <td>
                      A robot&apos;s work record: the work it did, the zones it was in, and incidents along the way.
                    </td>
                    <td>
                      <Status kind="demo" />
                    </td>
                  </tr>
                  <tr>
                    <th scope="row">Compute</th>
                    <td>Telemetry shared by the facility from its own machines.</td>
                    <td>
                      <Status kind="discussion" />
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
            <p className="small muted" style={{ marginTop: "var(--space-6)" }}>
              The field-by-field list for each asset class: <Todo id="telemetry-fields" />
            </p>
          </div>
        </section>

        <section className="section">
          <div className="wrap">
            <div className="section__head">
              <p className="eyebrow">Who sees what</p>
              <h2 className="h2">The owner&apos;s data stays the owner&apos;s</h2>
            </div>
            <div className="prose">
              <p>
                A machine&apos;s record belongs to whoever owns the machine. A lender or insurer sees it because the
                owner chose to seek financing or cover against it, and sees the part that bears on that decision.
              </p>
              <p>
                On the inference network this is already how the public view works: machines appear under opaque
                identifiers, operators are never named, and other people&apos;s traffic is visible only as a rounded
                token count per machine.
              </p>
              <p>
                The full access matrix by role (owner, lender, insurer, investor, trustee, public):{" "}
                <Todo id="data-access" />
              </p>
            </div>
          </div>
        </section>

        <section className="section">
          <div className="wrap">
            <div className="section__head">
              <p className="eyebrow">How it becomes priceable</p>
              <h2 className="h2">Four steps between a log line and a term sheet</h2>
            </div>
            <ol className="steps">
              <li>
                <div>
                  <h3 className="h3">Measured at the machine</h3>
                  <p>The record starts where the work happens, not in a report written afterwards.</p>
                </div>
              </li>
              <li>
                <div>
                  <h3 className="h3">Signed and attested</h3>
                  <p>
                    Machine logs are signed and attested, so a reader can tell the record came from the machine and has
                    not been edited since. <Link className="link" href="/security">Privacy and security</Link>.
                  </p>
                </div>
              </li>
              <li>
                <div>
                  <h3 className="h3">Turned into the inputs underwriters already use</h3>
                  <p>
                    Raw telemetry is not a credit file. It is reduced to the quantities a lender or insurer prices
                    with: how much the machine works, how reliably, what it brings in against what was contracted, and
                    what has gone wrong.
                  </p>
                </div>
              </li>
              <li>
                <div>
                  <h3 className="h3">Delivered to the people who decide</h3>
                  <p>
                    The lender, insurer or investor makes the decision with their own capital and their own models.
                    Munerate supplies the record and places the financing; it does not take the risk.
                  </p>
                </div>
              </li>
            </ol>
          </div>
        </section>

        <CtaBand
          title="See the data an underwriter would receive"
          actions={[
            { href: "/access/insurers", label: "Request the underwriting pack", primary: true },
            { href: "/access/credit", label: "Request deal access" },
          ]}
        />
      </div>
    </>
  );
}
