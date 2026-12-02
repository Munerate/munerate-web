import Link from "next/link";
import { Mark } from "@/components/Mark";
import { SiteNav } from "./SiteNav";

export function SiteHeader() {
  return (
    <header className="site-header">
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <div className="wrap site-header__bar">
        <Link className="site-header__brand" href="/" aria-label="munerate — home">
          <Mark />
          <span>munerate</span>
        </Link>
        <SiteNav />
      </div>
    </header>
  );
}
