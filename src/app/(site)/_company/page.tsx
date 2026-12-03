import type { Metadata } from "next";
import { CtaBand } from "@/components/site/CtaBand";
import { PageHero } from "@/components/site/PageHero";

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
        title="A team that ships and wins, in public."
        lede="Munerate is a financial rail for machines that work. It turns their telemetry into data that lenders, insurers and investors can price, places the financing, and instructs settlement. It is not a bank and not an insurer."
      />

      <div className="page-body">
        <section className="section">
          <div className="wrap">
            <div className="section__head" data-field-quiet>
              <p className="eyebrow">Founders</p>
              <h2 className="h2">Who runs it</h2>
            </div>
            <ul className="grid-2" style={{ listStyle: "none", margin: 0, padding: 0 }}>
              <li className="card">
                <p className="eyebrow" style={{ margin: 0 }}>
                  Co-founder
                </p>
                <h3 className="h2">Adam Place</h3>
                <p>
                  Serial entrepreneur and solutions architect. AMD ROCm Certified Associate, 15 years in tech with
                  solutions delivered to Fortune 500 companies and major global enterprises.
                </p>
              </li>
              <li className="card">
                <p className="eyebrow" style={{ margin: 0 }}>
                  Co-founder
                </p>
                <h3 className="h2">Logesh Rajappa</h3>
                <p>
                  Full-stack engineer with 8 years of experience. Previously at Infosys and Syncfusion, with software
                  delivered for WABCO, Walmart and IBM. Studied at Hindustan University.
                </p>
              </li>
            </ul>
            <ul className="grid-3" style={{ listStyle: "none", margin: "var(--space-8) 0 0", padding: 0 }}>
              <li className="card">
                <h3 className="h2">10 wins</h3>
                <p>The co-founders have won 10 top hackathon awards together.</p>
              </li>
              <li className="card">
                <h3 className="h2">150+ tests</h3>
                <p>Automated checks in the PodTorrent codebase, written alongside the product.</p>
              </li>
              <li className="card">
                <h3 className="h2">Hong Kong</h3>
                <p>Where Asia&apos;s machine makers meet global capital.</p>
              </li>
            </ul>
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
                    PodTorrent serves real inference on independently owned machines, each priced in US dollars.
                  </p>
                </div>
              </li>
              <li>
                <div>
                  <h3 className="h3">A robot credit and insurance demo, shown in public</h3>
                  <p>Demonstrated live on a robot in Hong Kong, 12 November 2026.</p>
                </div>
              </li>
              <li>
                <div>
                  <h3 className="h3">Compute financing open to applications</h3>
                  <p>Any facility that qualifies can be placed. Every financing is handled in confidence.</p>
                </div>
              </li>
            </ul>
          </div>
        </section>

        <section className="section">
          <div className="wrap">
            <div className="section__head" data-field-quiet>
              <p className="eyebrow">Press and talks</p>
              <h2 className="h2">Recent talks and live demos</h2>
            </div>
            <div className="table-scroll">
              <table className="kv">
                <tbody>
                  <tr>
                    <th scope="row">10 November 2026</th>
                    <td>
                      HKWD PechaKucha. Introducing PodTorrent to local web developers led directly to onboarding
                      early compute providers.
                    </td>
                  </tr>
                  <tr>
                    <th scope="row">12 November 2026</th>
                    <td>
                      Auki Labs, Kowloon. Live demo of robot credit ratings in retail. It showed where telemetry
                      should drive the risk engine.
                    </td>
                  </tr>
                  <tr>
                    <th scope="row">18 November 2026</th>
                    <td>
                      AI Tinkerers HK, at WeLab Bank. The demo featured live AI-driven financial analysis of
                      manufacturer financing.
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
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
