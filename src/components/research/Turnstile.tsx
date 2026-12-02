"use client";

import { useEffect, useRef } from "react";

declare global {
  interface Window {
    turnstile?: { render: (el: HTMLElement, opts: { sitekey: string }) => string; remove: (id: string) => void };
  }
}

const SRC = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";

/**
 * Cloudflare Turnstile, only when NEXT_PUBLIC_TURNSTILE_SITE_KEY is set.
 * Renders nothing otherwise; the honeypot, timing check and rate limit in
 * guardForm still apply. The widget adds its own hidden response field to
 * the enclosing form.
 */
export function Turnstile() {
  const ref = useRef<HTMLDivElement>(null);
  const sitekey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;

  useEffect(() => {
    const el = ref.current;
    if (!sitekey || !el) return;
    let id: string | undefined;
    const mount = () => {
      if (window.turnstile && !id) id = window.turnstile.render(el, { sitekey });
    };
    if (window.turnstile) mount();
    else {
      let script = document.querySelector<HTMLScriptElement>(`script[src="${SRC}"]`);
      if (!script) {
        script = document.createElement("script");
        script.src = SRC;
        script.async = true;
        document.head.appendChild(script);
      }
      script.addEventListener("load", mount);
    }
    return () => {
      if (id) window.turnstile?.remove(id);
    };
  }, [sitekey]);

  return sitekey ? <div ref={ref} /> : null;
}
