import type { Metadata } from "next";
import { CorrectionsForm } from "@/components/research/CorrectionsForm";
import { Disclosure } from "@/components/research/Disclosure";
import { PageHero } from "@/components/site/PageHero";
import { companyBySlug } from "@/lib/research/watchlist";

export const metadata: Metadata = {
  title: "Corrections — Compute Credit Watch",
  description: "Tell us if anything in Compute Credit Watch is wrong. We check every correction against the cited sources.",
};

export default async function Corrections({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  const company = companyBySlug((await searchParams).page ?? "");
  return (
    <>
      <PageHero
        eyebrow="Compute Credit Watch"
        title="Corrections"
        lede="If a figure, a date or a sentence is wrong, tell us. We check every correction against the cited sources and update the page, with the date, when we have made a mistake."
      />
      <div className="page-body">
        <section className="section">
          <div className="wrap">
            <CorrectionsForm defaultPage={company?.name ?? ""} />
            <p className="form__hint" style={{ marginTop: "var(--space-6)", maxWidth: "40rem" }}>
              Companies, rating agencies and readers are all welcome to use this form. An email address is optional and
              is used only to reply about this correction.
            </p>
          </div>
        </section>
        <section className="section">
          <div className="wrap">
            <Disclosure />
          </div>
        </section>
      </div>
    </>
  );
}
