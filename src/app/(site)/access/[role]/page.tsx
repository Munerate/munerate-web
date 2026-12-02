import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PageHero } from "@/components/site/PageHero";
import { AUDIENCES, audienceBySlug } from "@/content/site";
import { formToken } from "@/lib/security";
import { AccessForm } from "../AccessForm";

// The form token is signed per request: never prerender.
export const dynamic = "force-dynamic";

type Params = Promise<{ role: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const audience = audienceBySlug((await params).role);
  return audience ? { title: `${audience.title} — munerate`, description: audience.intro } : {};
}

export default async function AccessPage({ params }: { params: Params }) {
  const audience = audienceBySlug((await params).role);
  if (!audience) notFound();

  return (
    <>
      <PageHero plate="works"
        eyebrow={audience.who} title={audience.title} lede={audience.intro} />
      <div className="page-body">
        <section className="section">
          <div className="wrap">
            <AccessForm audience={audience} token={formToken(`access:${audience.slug}`)} />
            <p className="small muted" style={{ marginTop: "var(--space-8)", maxWidth: "var(--measure)" }}>
              Not the right form?{" "}
              {AUDIENCES.filter((a) => a.slug !== audience.slug).map((a, i, all) => (
                <span key={a.slug}>
                  <Link className="link" href={`/access/${a.slug}`}>
                    {a.who}
                  </Link>
                  {i < all.length - 1 ? ", " : "."}
                </span>
              ))}
            </p>
          </div>
        </section>
      </div>
    </>
  );
}
