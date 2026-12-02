import Link from "next/link";
import type { Metadata } from "next";
import { LegalDraft } from "@/components/site/LegalDraft";
import { Todo } from "@/components/site/Todo";

export const metadata: Metadata = { title: "Privacy — munerate" };

export default function Privacy() {
  return (
    <LegalDraft title="Privacy notice" updated="2 December 2026">
      <h2 className="h3">Who is responsible</h2>
      <p>
        The controller of personal data collected through this website: <Todo id="privacy-controller" />
      </p>

      <h2 className="h3">What we collect, and why</h2>
      <div className="table-scroll">
        <table className="kv">
          <thead>
            <tr>
              <th scope="col">When</th>
              <th scope="col">What</th>
              <th scope="col">Why</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <th scope="row">You submit a contact form</th>
              <td>Name, role, organisation, work email, the options you choose, and any notes you add.</td>
              <td>To assess and reply to your request.</td>
            </tr>
            <tr>
              <th scope="row">You subscribe to research</th>
              <td>Your email address, whether you confirmed it, and when.</td>
              <td>To send you Compute Credit Watch after you confirm. You can unsubscribe in one click.</td>
            </tr>
            <tr>
              <th scope="row">You report a correction</th>
              <td>What you tell us, and your email address if you give one.</td>
              <td>To check and fix the research, and to reply if you asked us to.</td>
            </tr>
            <tr>
              <th scope="row">You ask the agent a question</th>
              <td>
                The text of your question is sent to a machine on the PodTorrent network to be answered. We do not
                store it. The network records token counts, timings and cost, not content.
              </td>
              <td>To answer the question and show the request in the live view.</td>
            </tr>
            <tr>
              <th scope="row">You use any form or the agent</th>
              <td>
                A one-way hash of your IP address combined with the date and a secret. It changes every day and cannot
                be turned back into an address. We do not store IP addresses.
              </td>
              <td>To limit abuse.</td>
            </tr>
          </tbody>
        </table>
      </div>

      <h2 className="h3">What we do not do</h2>
      <ul>
        <li>No analytics, no advertising and no tracking pixels, on the website or in our emails.</li>
        <li>No selling or renting of personal data.</li>
        <li>
          No cookies for visitors. Your light or dark theme choice is kept in your own browser&apos;s storage and is
          never sent to us. The only cookie the site sets is a sign-in cookie for its administrator.
        </li>
      </ul>

      <h2 className="h3">Who else handles it</h2>
      <p>
        We use service providers to host the website, store submissions and send email. If spam protection by
        Cloudflare Turnstile is switched on, Cloudflare processes signals from your browser to tell people from bots.
        The agent&apos;s questions are processed by the independently owned machine that answers them.
      </p>
      <p>
        The confirmed list of processors, where they are located and how long each kind of record is kept:{" "}
        <Todo id="privacy-controller" />
      </p>

      <h2 className="h3">Your choices</h2>
      <ul>
        <li>Unsubscribe from research at any time using the link in any email.</li>
        <li>
          Ask us what we hold about you, or to correct or delete it, through the{" "}
          <Link href="/access/briefing">contact form</Link>. Depending on where you live you may have further rights under
          data protection law, including the right to complain to a regulator.
        </li>
      </ul>

      <h2 className="h3">Changes</h2>
      <p>We will update this notice when what we do changes. The date at the top shows the latest edit.</p>
    </LegalDraft>
  );
}
