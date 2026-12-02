import { PageHero } from "@/components/site/PageHero";
import { Status } from "@/components/site/Status";

/**
 * Shell for the three legal pages. They are drafts: each says so at the top
 * and must be reviewed by counsel before the site is relied on.
 */
export function LegalDraft({ title, updated, children }: { title: string; updated: string; children: React.ReactNode }) {
  return (
    <>
      <PageHero eyebrow="Legal" title={title}>
        <div className="btn-row">
          <Status kind="draft" />
        </div>
      </PageHero>
      <div className="page-body">
        <section className="section">
          <div className="wrap">
            <div className="notice" style={{ marginBottom: "var(--space-12)" }}>
              <p>
                <strong>Draft for legal review.</strong> This page has not been reviewed by a lawyer. It states our
                intent in plain language and will be replaced by reviewed text. Last edited {updated}.
              </p>
            </div>
            <div className="prose">{children}</div>
          </div>
        </section>
      </div>
    </>
  );
}
