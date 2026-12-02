import Link from "next/link";
import { ThemeToggle } from "@/components/ThemeToggle";
import { Plate } from "@/components/plates/Plate";
import { FOOTER } from "@/content/site";

/**
 * The footer carries the standing disclaimer on every page. The legal-entity
 * line stays a visible TODO until the details are supplied: the site states
 * no registration or licence it cannot back.
 */
export function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="site-footer__frieze" aria-hidden="true">
        <Plate name="skyline" />
        <Plate name="works" />
      </div>
      <div className="wrap">
        <div className="site-footer__grid">
          <div className="site-footer__col">
            <h2>munerate</h2>
            <p style={{ margin: 0, maxWidth: "30ch", lineHeight: 1.5 }}>
              Finance for intelligence. A financial rail for machines that work: not a bank, not an insurer.
            </p>
          </div>
          {FOOTER.map((col) => (
            <nav className="site-footer__col" key={col.title} aria-label={col.title}>
              <h2>{col.title}</h2>
              <ul>
                {col.links.map((l) => (
                  <li key={l.href}>
                    <Link href={l.href}>{l.label}</Link>
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>

        <div className="site-footer__legal">
          <p>
            This website is general information only. It is not investment, legal, tax or insurance advice, and it is not
            an offer or solicitation to buy or sell any security, loan, insurance contract or other financial product in
            any jurisdiction. Munerate does not lend, insure or hold client money. Anything described as in pilot, in
            development, in discussion or on the roadmap is not available today and may change or not happen.
            Illustrative figures are examples, not terms. See the <Link href="/legal/disclaimer">Disclaimer</Link>,{" "}
            <Link href="/legal/terms">Terms</Link> and <Link href="/legal/privacy">Privacy</Link> pages.
          </p>
        </div>

        <div className="site-footer__meta">
          <span>© {new Date().getFullYear()} munerate</span>
          <ThemeToggle />
        </div>
      </div>
    </footer>
  );
}
