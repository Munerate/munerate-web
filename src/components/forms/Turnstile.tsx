"use client";

import Script from "next/script";

/**
 * Cloudflare Turnstile, only when a site key is configured. Without it the
 * forms still have the honeypot, the timing check and the rate limit.
 * The widget posts its token as `cf-turnstile-response`.
 */
export function Turnstile() {
  const siteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;
  if (!siteKey) return null;
  return (
    <>
      <Script src="https://challenges.cloudflare.com/turnstile/v0/api.js" strategy="lazyOnload" />
      <div className="cf-turnstile" data-sitekey={siteKey} data-theme="auto" />
    </>
  );
}
