import type { Metadata } from "next";
import { AudienceRouter } from "@/components/site/AudienceRouter";
import { PageHero } from "@/components/site/PageHero";

export const metadata: Metadata = {
  title: "Contact — munerate",
  description: "One short form per audience. Every request is read by a person.",
};

export default function Access() {
  return (
    <>
      <PageHero
        scene="works"
        sceneLabel="A line of robot arms working along a conveyor"
        eyebrow="Contact"
        title="Tell us who you are"
        lede="All contact goes through a short form, so your request arrives with the context we need to answer it properly. Every request is read by a person."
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
