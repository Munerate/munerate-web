/**
 * What changed between the published page and a new draft, in plain
 * sentences. Shown to the reviewer, and reused as the body of an issue.
 * Pure: no I/O.
 */
import { METRIC_LABELS } from "./score";
import { METRIC_KEYS, type CompanyData, type ScoreResult } from "./types";

const fmt = (v: number | null, unit: "usdm" | "pct" | "years") => {
  if (v == null) return "not disclosed";
  if (unit === "pct") return `${v}%`;
  if (unit === "years") return `${v} years`;
  return Math.abs(v) >= 1000 ? `$${(v / 1000).toFixed(1)}bn` : `$${Math.round(v)}m`;
};

export function formatMetric(v: number | null, unit: "usdm" | "pct" | "years") {
  return fmt(v, unit);
}

export function diffCompany(
  prev: { data: CompanyData; score: ScoreResult } | null,
  next: { data: CompanyData; score: ScoreResult },
): string[] {
  if (!prev) return ["First published page for this company."];
  const out: string[] = [];

  if (prev.data.asOf !== next.data.asOf)
    out.push(`Figures now as of ${next.data.asOf} (previously ${prev.data.asOf}).`);

  for (const k of METRIC_KEYS) {
    const a = prev.data.metrics[k].value;
    const b = next.data.metrics[k].value;
    if (a === b) continue;
    const { label, unit } = METRIC_LABELS[k];
    out.push(`${label}: ${fmt(a, unit)} → ${fmt(b, unit)}.`);
  }

  const key = (d: { name: string }) => d.name.toLowerCase().replace(/\s+/g, " ");
  const before = new Map(prev.data.debt.map((d) => [key(d), d]));
  const after = new Map(next.data.debt.map((d) => [key(d), d]));
  for (const [k, d] of after) {
    const old = before.get(k);
    if (!old) out.push(`New instrument: ${d.name} (${fmt(d.principalUsdM, "usdm")}, matures ${d.maturity ?? "not stated"}).`);
    else {
      if (old.principalUsdM !== d.principalUsdM)
        out.push(`${d.name}: principal ${fmt(old.principalUsdM, "usdm")} → ${fmt(d.principalUsdM, "usdm")}.`);
      if (old.maturity !== d.maturity)
        out.push(`${d.name}: maturity ${old.maturity ?? "not stated"} → ${d.maturity ?? "not stated"}.`);
      if (old.rate !== d.rate) out.push(`${d.name}: rate ${old.rate ?? "not stated"} → ${d.rate ?? "not stated"}.`);
    }
  }
  for (const [k, d] of before) if (!after.has(k)) out.push(`No longer listed: ${d.name}.`);

  const rk = (r: { agency: string; subject: string }) => `${r.agency}|${r.subject}`.toLowerCase();
  const rBefore = new Map(prev.data.ratings.map((r) => [rk(r), r]));
  for (const r of next.data.ratings) {
    const old = rBefore.get(rk(r));
    if (!old) out.push(`Published rating added: ${r.agency} ${r.rating} (${r.subject}), ${r.date}.`);
    else if (old.rating !== r.rating || old.outlook !== r.outlook)
      out.push(
        `${r.agency} (${r.subject}): ${old.rating}${old.outlook ? `, ${old.outlook}` : ""} → ${r.rating}${r.outlook ? `, ${r.outlook}` : ""}, ${r.date}.`,
      );
  }

  if (prev.score.score !== next.score.score)
    out.push(`Munerate score: ${prev.score.score ?? "not scored"} → ${next.score.score ?? "not scored"}.`);

  const texts = (d: CompanyData) =>
    new Set([...d.summary, ...d.maturities, ...d.concentration, ...d.depreciation, ...d.ratingsView].map((s) => s.text));
  const tb = texts(prev.data);
  const ta = texts(next.data);
  const added = [...ta].filter((t) => !tb.has(t)).length;
  const removed = [...tb].filter((t) => !ta.has(t)).length;
  if (added || removed) out.push(`Commentary: ${added} sentence(s) added, ${removed} removed.`);

  return out.length ? out : ["No change to figures, instruments, ratings or commentary."];
}
