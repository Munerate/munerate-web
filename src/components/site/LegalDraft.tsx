import { PageHero } from "@/components/site/PageHero";

/**
 * Shell for the three legal pages. They are drafts: each says so at the top
 * and must be reviewed by counsel before the site is relied on.
 */
export function LegalDraft({ title, updated, children }: { title: string; updated: string; children: React.ReactNode }) {
  return (
    <>
      <PageHero eyebrow="Legal" title={title} />
      <div className="page-body">
        <section className="section">
          <div className="wrap">
            <p className="small muted" style={{ marginBottom: "var(--space-8)" }}>Last updated {updated}.</p>
            <div className="prose">{children}</div>
          </div>
        </section>
      </div>
    </>
  );
}
