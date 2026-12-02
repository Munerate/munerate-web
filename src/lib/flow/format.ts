/** Number formats for the live view. Small amounts are shown in full: a request costs fractions of a cent. */

export function fmtCount(n: number): string {
  if (n >= 1e6) return (n / 1e6).toFixed(n >= 1e7 ? 0 : 1) + "M";
  if (n >= 1e4) return Math.round(n / 1e3) + "k";
  if (n >= 1e3) return (n / 1e3).toFixed(1) + "k";
  return String(Math.round(n));
}

export function fmtUsd(v: number | null | undefined): string {
  if (v == null || !Number.isFinite(v)) return "–";
  const a = Math.abs(v);
  if (a === 0) return "$0.00";
  if (a < 0.0001) return "<$0.0001";
  if (a < 0.01) return "$" + a.toLocaleString("en-GB", { maximumSignificantDigits: 2 });
  return "$" + a.toLocaleString("en-GB", { maximumFractionDigits: 2, minimumFractionDigits: 2 });
}

export const usdFine = (v: number | null | undefined): string =>
  !v ? "$0" : v < 0.01 ? "$" + v.toFixed(v < 0.0001 ? 7 : 5).replace(/0+$/, "").replace(/\.$/, "") : fmtUsd(v);

export const secs = (ms: number | null | undefined): string =>
  ms == null ? "–" : ms >= 10_000 ? `${(ms / 1000).toFixed(1)} s` : ms >= 1000 ? `${(ms / 1000).toFixed(2)} s` : `${Math.round(ms)} ms`;

/** "org/Model-Name-4bit" → "Model-Name-4bit": the part people recognise. */
export const shortModel = (id: string | undefined): string => (id ? id.slice(id.lastIndexOf("/") + 1) : "");

/** A machine's public name: its opaque id, shortened. Never an operator's name. */
export const machineName = (id: string, label?: string): string =>
  label || `Machine ${id.replace(/^n_/, "").replace(/~/g, "·").slice(0, 6)}`;

export const priceLabel = (usdPerMTok: number | undefined, free?: boolean): string =>
  usdPerMTok == null ? "" : usdPerMTok === 0 || free ? "free" : `$${usdPerMTok.toLocaleString("en-GB", { maximumFractionDigits: 2 })} / M tok`;
