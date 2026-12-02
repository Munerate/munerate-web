import type { Metadata } from "next";
import { LegalDraft } from "@/components/site/LegalDraft";

export const metadata: Metadata = { title: "Disclaimer — munerate" };

export default function Disclaimer() {
  return (
    <LegalDraft title="Disclaimer" updated="2 December 2026">
      <h2 className="h3">General information only</h2>
      <p>
        This website describes what Munerate does and is building. It is general information. It is not investment,
        legal, tax, accounting or insurance advice, and you should not rely on it to make a decision. Take your own
        professional advice.
      </p>

      <h2 className="h3">Not an offer</h2>
      <p>
        Nothing on this website is an offer, invitation or solicitation to buy, sell, subscribe for or arrange any
        security, loan, insurance contract or other financial product or service, in any jurisdiction. Requesting
        information through a form is not an application for credit or insurance and creates no obligation on either
        side.
      </p>

      <h2 className="h3">What Munerate is not</h2>
      <p>
        Munerate is not a bank, a lender or an insurer. It does not accept deposits, lend, underwrite insurance, or
        hold client money. Where financing or insurance is described, it is provided by third parties using their own
        capital and their own judgement.
      </p>
      <p>
        This website does not state that Munerate holds any licence, registration or authorisation.
      </p>

      <h2 className="h3">No returns are promised or implied</h2>
      <p>
        Nothing on this website promises, projects or implies a return on any investment or loan. Lending against
        machines carries risk, including the risk of losing the capital lent.
      </p>

      <h2 className="h3">What is live and what is not</h2>
      <p>
        Items labelled open alpha, demo, in pilot, in development or roadmap are at that stage and are not commercially
        available today. They may change, be delayed or not happen. An invitation to apply for financing is not an
        offer or a commitment of capital: every financing depends on the facility qualifying and on a capital
        provider&apos;s own decision.
      </p>

      <h2 className="h3">Illustrative and simulated material</h2>
      <p>
        The financing simulator, the robot credit score demonstration and anything labelled illustrative or simulated
        are examples. Their outputs are arithmetic on assumptions you can see and change. They are not quotes, terms,
        ratings of any real machine, or predictions.
      </p>

      <h2 className="h3">The live network view and the agent</h2>
      <p>
        The live view shows activity on the PodTorrent network, which is in open alpha. Dollar amounts shown are
        metered amounts at each machine&apos;s own price, not a record of payments made: payouts to operators are
        being switched on in stages and may not yet apply to the activity you see. The agent is an open language model
        running on an independently owned machine. Its answers can be wrong and are not advice or statements by
        Munerate.
      </p>

      <h2 className="h3">Research</h2>
      <p>
        Compute Credit Watch is opinion based on public information. It is not investment, legal or tax advice, not an
        offer or solicitation, and makes no recommendation to buy, sell or hold any security. Munerate has a commercial
        interest in distributed compute, which the research favours. The data may be wrong or out of date. Each page
        carries its own disclosure, its date of last update, and a link to report a correction.
      </p>

      <h2 className="h3">Accuracy and liability</h2>
      <p>
        We try to keep this website accurate and we correct errors when we find them, but we give no warranty that it
        is complete, accurate or current. To the extent the law allows, Munerate accepts no liability for loss arising
        from use of or reliance on this website.
      </p>
    </LegalDraft>
  );
}
