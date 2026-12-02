"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { NAV } from "@/content/site";

/** Primary navigation. A plain list on desktop; a disclosure on narrow screens. */
export function SiteNav() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  useEffect(() => setOpen(false), [pathname]);

  // The homepage cover hides the header until the reader starts down the page
  // (site.css: `.site:has(.cover) .site-header`).
  useEffect(() => {
    const root = document.documentElement;
    const update = () => {
      if (window.scrollY > window.innerHeight * 0.45) root.dataset.scrolled = "";
      else delete root.dataset.scrolled;
    };
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, [pathname]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <>
      <button
        type="button"
        className="site-nav__toggle"
        aria-expanded={open}
        aria-controls="site-nav"
        onClick={() => setOpen((v) => !v)}
      >
        {open ? "Close" : "Menu"}
      </button>
      <nav id="site-nav" className="site-nav" aria-label="Primary" data-open={open ? "" : undefined}>
        <ul className="site-nav__list">
          {NAV.map((item) => (
            <li key={item.href}>
              <Link href={item.href} aria-current={pathname.startsWith(item.href) ? "page" : undefined}>
                {item.label}
              </Link>
            </li>
          ))}
          <li>
            <Link className="btn btn--primary" href="/access/credit">
              Request deal access
            </Link>
          </li>
        </ul>
      </nav>
    </>
  );
}
