import type { Metadata } from "next";
import LiveNetwork from "@/components/live/LiveNetwork";
import { CtaBand } from "@/components/site/CtaBand";
import { PageHero } from "@/components/site/PageHero";
import { Status } from "@/components/site/Status";
import { PODTORRENT_URL } from "@/content/site";

export const metadata: Metadata = {
  title: "Inference Pools — munerate",
  description:
    "PodTorrent is Munerate's open-source inference network: independently owned machines serving open models, priced in dollars. No token. Open source.",
};

export default function InferencePools() {
  return (
    <>
      <PageHero
        scene="rack"
        sceneLabel="A GPU server rack with its sleds, fans and cabling, drawn as an engraving"
        eyebrow="Asset class · Inference Pools"
        title="Local compute. Global inference."
        lede="PodTorrent is our open-source inference network: independently owned machines serving open models, each setting its own price in US dollars, behind one OpenAI-compatible API. No token. Paid in dollars. Open source."
      >
        <div className="btn-row">
          <a className="btn btn--primary" href={PODTORRENT_URL} rel="noopener">
            Run a node or buy inference ↗
          </a>
          <Status kind="open">Connect your machine now</Status>
        </div>
      </PageHero>

      <div className="page-body">
        <section className="section">
          <div className="wrap">
            <div className="section__head" data-field-quiet>
              <p className="eyebrow">The order of work</p>
              <h2 className="h2">Supply, then paid demand, then financing of the machines</h2>
              <p className="lede">
                A machine has to exist and be measured before anyone can pay it, and it has to be paid before anyone
                can lend against it. We are doing these in order.
              </p>
            </div>
            <ol className="steps">
              <li>
                <div>
                  <h3 className="h3">
                    Supply <Status kind="alpha">Connect your machine now</Status>
                  </h3>
                  <p>
                    Anyone can run a node on any hardware and set a price in dollars. The software that runs on an
                    operator&apos;s machine is open source under the Apache-2.0 licence. The network is live
                    today: inference is real.
                  </p>
                </div>
              </li>
              <li>
                <div>
                  <h3 className="h3">
                    Paid demand <Status kind="alpha">Open now</Status>
                  </h3>
                  <p>
                    Buyers call one OpenAI-compatible API. Every request is metered in US dollars at the price the
                    machine set. Payment is in dollars, never a token.
                  </p>
                </div>
              </li>
              <li>
                <div>
                  <h3 className="h3">
                    Financing of the machines <Status kind="roadmap" />
                  </h3>
                  <p>
                    Once machines have a paid record, that record is what a lender can price. This step follows the
                    first two.
                  </p>
                </div>
              </li>
            </ol>
          </div>
        </section>

        <section className="section" id="live">
          <div className="wrap">
            <div className="section__head" data-field-quiet>
              <p className="eyebrow">The network, now</p>
              <h2 className="h2">Ask it something and watch a machine answer</h2>
              <p className="lede">
                Your question goes to a machine on the network. What you see is that request: the wait, the tokens,
                and the cost in dollars metered to the machine that served it.
              </p>
            </div>
            <LiveNetwork />
          </div>
        </section>

        <section className="section">
          <div className="wrap">
            <div className="section__head" data-field-quiet>
              <p className="eyebrow">What a receipt does and does not prove</p>
              <h2 className="h2">Counts, timings and money. Never content.</h2>
            </div>
            <div className="prose">
              <p>
                For each request the network records token counts, timings and cost. It does not store prompts or
                responses.
              </p>
              <p>
                A receipt shows that both sides saw the same token counts. It does not prove the counts are right, or
                that the machine ran the model it claims. We say so because a lender will ask, and because closing
                that gap is part of the work.
              </p>
              <p>
                <a className="link" href="https://docs.podtorrent.com/concepts/receipts-and-billing" rel="noopener">
                  Receipts and billing in the PodTorrent documentation ↗
                </a>
              </p>
            </div>
          </div>
        </section>

        <CtaBand
          title="Operators and inference buyers"
          text="Running a node and buying inference both happen on PodTorrent."
          actions={[
            { href: PODTORRENT_URL, label: "Go to PodTorrent", primary: true, external: true },
            { href: "https://github.com/podtorrent", label: "Source on GitHub", external: true },
          ]}
        />
      </div>
    </>
  );
}
