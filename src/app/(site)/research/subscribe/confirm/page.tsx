import type { Metadata } from "next";
import Link from "next/link";
import { TokenForm } from "@/components/research/TokenForm";
import { PageHero } from "@/components/site/PageHero";
import { confirmTokenValid } from "@/lib/subscribers";

export const metadata: Metadata = {
  title: "Confirm your subscription — Compute Credit Watch",
  robots: { index: false, follow: false },
};

export default async function Confirm({ searchParams }: { searchParams: Promise<{ t?: string }> }) {
  const token = (await searchParams).t ?? "";
  const valid = confirmTokenValid(token);
  return (
    <>
      <PageHero
        eyebrow="Compute Credit Watch"
        title="Confirm your subscription"
        lede={
          valid
            ? "Press the button to confirm. Until you do, you are not subscribed and nothing will be sent."
            : "This confirmation link is invalid or has expired."
        }
      >
        <div style={{ marginTop: "var(--space-8)" }}>
          {valid ? (
            <TokenForm kind="confirm" token={token} />
          ) : (
            <Link className="btn" href="/research#subscribe">
              Subscribe again
            </Link>
          )}
        </div>
      </PageHero>
      <div className="page-body" />
    </>
  );
}
