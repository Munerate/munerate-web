import type { Metadata } from "next";
import { AudienceRouter } from "@/components/site/AudienceRouter";
import { PageHero } from "@/components/site/PageHero";

export const metadata: Metadata = {
  title: "Request deal access — munerate",
  description: "Tell us who you are and your request goes to the right place. Every request is read by a person.",
};

export default function Access() {
  return (
    <>
      <PageHero
        scene="works"
        sceneLabel="A line of robot arms working along a conveyor"
        eyebrow="Request deal access"
        title="First, tell us who you are"
        lede="Lenders, insurers, investors, machine owners and partners each need something different from us. Pick the one closest to you and the short form that follows will ask only what matters for it. Every request is read by a person."
      />
      <div className="page-body">
        <section className="section">
          <div className="wrap">
            <AudienceRouter />
          </div>
        </section>
      </div>
    </>
  );
}
