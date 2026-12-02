import Link from "next/link";
import type { Metadata } from "next";
import { PageHero } from "@/components/site/PageHero";
import { Status } from "@/components/site/Status";
import { Todo } from "@/components/site/Todo";

export const metadata: Metadata = {
  title: "Privacy and security — munerate",
  description: "Signed, attested machine logs today, and what is in development.",
};

export default function Security() {
  return (
    <>
      <PageHero
        eyebrow="Privacy and security"
        title="A record is only worth financing if it can be trusted"
        lede="Two questions decide that: did this come from the machine, and who else can read it."
      />

      <div className="page-body">
        <section className="section">
          <div className="wrap">
            <div className="section__head">
              <p className="eyebrow">Today</p>
              <h2 className="h2">
                Signed, attested machine logs <Status kind="live">Today</Status>
              </h2>
            </div>
            <div className="prose">
              <p>
                Machine logs are signed and attested. A signature ties a record to the machine that produced it;
                attestation lets a third party check that the record has not been altered since.
              </p>
              <p>
                How this is done in practice: <Todo id="attestation" />
              </p>
            </div>
          </div>
        </section>

        <section className="section">
          <div className="wrap">
            <div className="section__head">
              <p className="eyebrow">Next</p>
              <h2 className="h2">
                Hardware-backed privacy <Status kind="development" />
              </h2>
            </div>
            <div className="prose">
              <p>
                In development in-house: hardware-backed privacy for machine data, built to hold up against quantum-era
                attacks.
              </p>
            </div>
          </div>
        </section>

        <section className="section">
          <div className="wrap">
            <div className="section__head">
              <p className="eyebrow">This website</p>
              <h2 className="h2">What the site itself does with your data</h2>
            </div>
            <div className="prose">
              <ul>
                <li>No analytics, no advertising trackers and no consent banner, because there is nothing to consent to.</li>
                <li>
                  Forms are handled on our server. What you submit is stored so we can reply, and is not shared or
                  sold.
                </li>
                <li>
                  We do not store your IP address. Rate limits use a one-way hash that changes every day and cannot be
                  turned back into an address.
                </li>
                <li>
                  Questions you put to the agent on the homepage are sent to a machine on the inference network to be
                  answered. We do not store them. Do not include personal or confidential information.
                </li>
              </ul>
              <p>
                The detail is in the <Link href="/legal/privacy">privacy notice</Link>.
              </p>
            </div>
          </div>
        </section>
      </div>
    </>
  );
}
