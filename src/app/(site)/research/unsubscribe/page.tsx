import type { Metadata } from "next";
import { TokenForm } from "@/components/research/TokenForm";
import { PageHero } from "@/components/site/PageHero";
import { unsubscribeTokenValid } from "@/lib/subscribers";

export const metadata: Metadata = {
  title: "Unsubscribe — Compute Credit Watch",
  robots: { index: false, follow: false },
};

export default async function Unsubscribe({ searchParams }: { searchParams: Promise<{ t?: string }> }) {
  const token = (await searchParams).t ?? "";
  const valid = unsubscribeTokenValid(token);
  return (
    <>
      <PageHero
        eyebrow="Compute Credit Watch"
        title="Unsubscribe"
        lede={
          valid
            ? "Press the button and you will receive no further issues."
            : "This unsubscribe link is invalid. Use the link at the foot of the most recent issue."
        }
      >
        {valid ? (
          <div style={{ marginTop: "var(--space-8)" }}>
            <TokenForm kind="unsubscribe" token={token} />
          </div>
        ) : null}
      </PageHero>
      <div className="page-body" />
    </>
  );
}
