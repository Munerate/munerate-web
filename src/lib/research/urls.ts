/** Absolute URLs for links in emails. No host is hard-coded beyond the dev default. */
export function siteUrl(): string {
  const explicit = process.env.SITE_URL;
  if (explicit) return explicit.replace(/\/+$/, "");
  const vercel = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  if (vercel) return `https://${vercel}`;
  return "http://localhost:3000";
}

export const abs = (path: string) => `${siteUrl()}${path.startsWith("/") ? path : `/${path}`}`;
