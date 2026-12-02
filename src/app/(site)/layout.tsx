import { SiteFooter } from "@/components/site/SiteFooter";
import { SiteHeader } from "@/components/site/SiteHeader";

/**
 * Shell for the institutional pages: header, main, footer with the standing
 * disclaimer. Each page mounts its own <GuillocheField /> state so the
 * engraving can differ per section while the shell stays one thing.
 */
export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="site">
      <SiteHeader />
      <main id="main">{children}</main>
      <SiteFooter />
    </div>
  );
}
