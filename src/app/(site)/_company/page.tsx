import type { Metadata } from "next";
import { CtaBand } from "@/components/site/CtaBand";
import { PageHero } from "@/components/site/PageHero";
import { Todo } from "@/components/site/Todo";

export const metadata: Metadata = {
  title: "Company — munerate",
  description: "Who Munerate is, what it has done so far, where it has spoken, and its open-source work.",
};

const REPOS = [
  {
    name: "podtorrent-desktop",
    href: "https://github.com/podtorrent/podtorrent-desktop",
    text: "Run large language models across machines: each peer serves a slice of the layers.",
  },
  {
    name: "podtorrent-agent",
    href: "https://github.com/podtorrent/podtorrent-agent",
    text: "The node agent: connect your own OpenAI-compatible engine to the network.",
  },
  {
    name: "podtorrent-docs",
    href: "https://github.com/podtorrent/podtorrent-docs",
    text: "Source of the public documentation at docs.podtorrent.com.",
  },
];

export default function Company() {
  return (
    <>
      <PageHero
        eyebrow="Company"
        title="Finance for intelligence"
        lede="Munerate is a financial rail for machines that work. It turns their telemetry into data that lenders, insurers and investors can price, places the financing, and instructs settlement. It is not a bank and not an insurer."
      />

      <div className="page-body">
        <section className="section">
          <div className="wrap">
            <div className="section__head" data-field-quiet>
              <p className="eyebrow">Founders</p>
              <h2 className="h2">Who runs it</h2>
            </div>
            <p>
              <Todo id="founders" />
            </p>
          </div>
        </section>

        <section className="section">
          <div className="wrap">
            <div className="section__head" data-field-quiet>
              <p className="eyebrow">Record</p>
              <h2 className="h2">What exists today</h2>
              <p className="lede">An early company should be read by what it has shipped.</p>
            </div>
            <ul className="steps">
              <li>
                <div>
                  <h3 className="h3">An open-source inference network in open alpha</h3>
                  <p>
                    PodTorrent serves real inference on independently owned machines. Balances are testnet balances and
                    payouts are not switched on.
                  </p>
                </div>
              </li>
              <li>
                <div>
                  <h3 className="h3">A robot credit and insurance demo, shown in public</h3>
                  <p>Demonstrated on a robot at Robots &amp; Beers, Hong Kong, 12 November 2026.</p>
                </div>
              </li>
              <li>
                <div>
                  <h3 className="h3">One data-centre financing in discussion</h3>
                  <p>The facility and the parties are not named.</p>
                </div>
              </li>
            </ul>
            <p className="small muted" style={{ marginTop: "var(--space-6)" }}>
              Founding date and further milestones: <Todo id="record" />
            </p>
          </div>
        </section>

        <section className="section">
          <div className="wrap">
            <div className="section__head" data-field-quiet>
              <p className="eyebrow">Press and talks</p>
              <h2 className="h2">Where we have spoken</h2>
            </div>
            <table className="kv">
              <tbody>
                <tr>
                  <th scope="row">12 November 2026</th>
                  <td>Robots &amp; Beers meetup, Hong Kong. Live robot demo.</td>
                </tr>
              </tbody>
            </table>
            <p className="small muted" style={{ marginTop: "var(--space-6)" }}>
              <Todo id="press" />
            </p>
          </div>
        </section>

        <section className="section">
          <div className="wrap">
            <div className="section__head" data-field-quiet>
              <p className="eyebrow">Open source</p>
              <h2 className="h2">Code you can read</h2>
              <p className="lede">
                Everything that runs on an operator&apos;s machine is public under the Apache-2.0 licence.
              </p>
            </div>
            <ul className="grid-3" style={{ listStyle: "none", margin: 0, padding: 0 }}>
              {REPOS.map((r) => (
                <li key={r.name} style={{ display: "grid" }}>
                  <a className="card" href={r.href} rel="noopener">
                    <h3 className="h3">{r.name}</h3>
                    <p>{r.text}</p>
                    <span className="card__more">GitHub ↗</span>
                  </a>
                </li>
              ))}
            </ul>
            <p className="small muted" style={{ marginTop: "var(--space-6)" }}>
              <Todo id="repos" />
            </p>
          </div>
        </section>

        <CtaBand
          title="Talk to us"
          text="All contact goes through a short form so your request arrives with context."
          actions={[
            { href: "/access/equity", label: "Request the deck", primary: true },
            { href: "/access/briefing", label: "Request a briefing" },
            { href: "/access", label: "All audiences" },
          ]}
        />
      </div>
    </>
  );
}
