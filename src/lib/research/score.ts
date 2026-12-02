/**
 * The Munerate score — method v0.1 (draft).
 *
 * Pure and deterministic: the same disclosed inputs always give the same
 * score, and the model that reads filings never computes or sees it. The
 * method page (/research/method) is rendered from the tables in this file,
 * so what is published is what runs.
 *
 * It is an opinion expressed as arithmetic. It is not a credit rating.
 */
import type { CompanyData, MetricKey, ScoreResult, SubScore } from "./types";

export const METHOD_VERSION = "0.1-draft";

/** Below this share of the method's weight, no score is shown. */
export const MIN_COVERAGE = 0.6;

/** [input, score] anchors; linear between them, clamped at the ends. */
type Curve = ReadonlyArray<readonly [number, number]>;

export interface Component {
  key: string;
  label: string;
  weight: number;
  inputLabel: string;
  /** What is divided by what, in words. */
  formula: string;
  needs: readonly MetricKey[];
  curve: Curve;
  /** Why this is in the score, and what it deliberately ignores. */
  rationale: string;
  compute(m: Record<MetricKey, number | null>): number | null;
}

export const COMPONENTS: readonly Component[] = [
  {
    key: "leverage",
    label: "Leverage",
    weight: 0.2,
    inputLabel: "Net debt ÷ EBITDA",
    formula: "(total debt − cash) ÷ trailing-twelve-month EBITDA",
    needs: ["totalDebtUsdM", "cashUsdM", "ebitdaTtmUsdM"],
    curve: [[0, 100], [1, 95], [3, 70], [5, 40], [8, 0]],
    rationale:
      "How many years of current earnings the debt represents. EBITDA flatters a business whose main cost is depreciating hardware, which is why depreciation is scored separately rather than ignored.",
    compute(m) {
      if (m.totalDebtUsdM == null || m.cashUsdM == null || m.ebitdaTtmUsdM == null) return null;
      const net = m.totalDebtUsdM - m.cashUsdM;
      if (net <= 0) return 0; // net cash: best anchor
      if (m.ebitdaTtmUsdM <= 0) return Infinity; // debt with no earnings: worst anchor
      return net / m.ebitdaTtmUsdM;
    },
  },
  {
    key: "interest-cover",
    label: "Interest cover",
    weight: 0.15,
    inputLabel: "EBITDA ÷ interest expense",
    formula: "trailing-twelve-month EBITDA ÷ trailing-twelve-month interest expense",
    needs: ["ebitdaTtmUsdM", "interestExpenseTtmUsdM"],
    curve: [[1, 0], [2, 30], [5, 70], [10, 100]],
    rationale: "Whether current earnings pay the interest bill, and with how much room.",
    compute(m) {
      if (m.ebitdaTtmUsdM == null || m.interestExpenseTtmUsdM == null) return null;
      if (m.interestExpenseTtmUsdM <= 0) return Infinity; // no interest: best anchor
      return m.ebitdaTtmUsdM / m.interestExpenseTtmUsdM;
    },
  },
  {
    key: "maturity-wall",
    label: "Maturity wall",
    weight: 0.15,
    inputLabel: "Debt due in 24 months ÷ (cash + operating cash flow)",
    formula: "principal maturing within 24 months ÷ (cash + trailing-twelve-month operating cash flow)",
    needs: ["debtDueWithin24mUsdM", "cashUsdM", "operatingCashFlowTtmUsdM"],
    curve: [[0.25, 100], [1, 50], [2, 0]],
    rationale:
      "How much of the near-term debt could be met without refinancing. A buildout financed on short paper depends on markets staying open.",
    compute(m) {
      if (m.debtDueWithin24mUsdM == null || m.cashUsdM == null || m.operatingCashFlowTtmUsdM == null) return null;
      if (m.debtDueWithin24mUsdM <= 0) return 0;
      const cover = m.cashUsdM + m.operatingCashFlowTtmUsdM;
      return cover <= 0 ? Infinity : m.debtDueWithin24mUsdM / cover;
    },
  },
  {
    key: "capex-funding",
    label: "Capex self-funding",
    weight: 0.15,
    inputLabel: "Operating cash flow ÷ capex",
    formula: "trailing-twelve-month operating cash flow ÷ trailing-twelve-month capital expenditure",
    needs: ["operatingCashFlowTtmUsdM", "capexTtmUsdM"],
    curve: [[0.2, 0], [0.5, 30], [1, 70], [1.5, 100]],
    rationale: "How much of the buildout the business pays for itself, and how much must be raised.",
    compute(m) {
      if (m.operatingCashFlowTtmUsdM == null || m.capexTtmUsdM == null) return null;
      if (m.capexTtmUsdM <= 0) return Infinity;
      return m.operatingCashFlowTtmUsdM / m.capexTtmUsdM;
    },
  },
  {
    key: "concentration",
    label: "Customer concentration",
    weight: 0.15,
    inputLabel: "Largest customer, % of revenue",
    formula: "revenue from the largest disclosed customer ÷ total revenue",
    needs: ["topCustomerRevenuePct"],
    curve: [[10, 100], [25, 70], [50, 30], [75, 0]],
    rationale:
      "Debt serviced by one or two contracts is exposed to those counterparties' own plans. If no customer is disclosed above the reporting threshold, the threshold itself is used and cited.",
    compute: (m) => m.topCustomerRevenuePct,
  },
  {
    key: "depreciation",
    label: "Depreciation assumption",
    weight: 0.1,
    inputLabel: "Stated useful life of servers, years",
    formula: "the useful life the company states for servers and network equipment",
    needs: ["serverUsefulLifeYears"],
    curve: [[4, 100], [5, 75], [6, 50], [8, 0]],
    rationale:
      "A longer assumed life lowers the depreciation charge and raises reported earnings. This component is a judgement of ours: we think accelerator hardware loses economic value faster than the longer schedules assume. It scores the assumption, not the people who chose it.",
    compute: (m) => m.serverUsefulLifeYears,
  },
  {
    key: "contracted-cover",
    label: "Contracted cover",
    weight: 0.1,
    inputLabel: "Contracted backlog ÷ total debt",
    formula: "remaining performance obligations (or disclosed contracted backlog) ÷ total debt",
    needs: ["contractedBacklogUsdM", "totalDebtUsdM"],
    curve: [[0, 0], [1, 50], [3, 100]],
    rationale:
      "How much signed revenue stands behind the debt. It does not test whether the counterparties can pay, which is what concentration is for.",
    compute(m) {
      if (m.contractedBacklogUsdM == null || m.totalDebtUsdM == null) return null;
      if (m.totalDebtUsdM <= 0) return Infinity;
      return m.contractedBacklogUsdM / m.totalDebtUsdM;
    },
  },
];

/** Piecewise-linear interpolation over the anchors, clamped. */
export function interpolate(curve: Curve, x: number): number {
  const first = curve[0]!;
  const last = curve[curve.length - 1]!;
  if (x <= first[0]) return first[1];
  if (x >= last[0]) return last[1];
  for (let i = 1; i < curve.length; i++) {
    const [x1, y1] = curve[i]!;
    const [x0, y0] = curve[i - 1]!;
    if (x <= x1) return y0 + ((x - x0) / (x1 - x0)) * (y1 - y0);
  }
  return last[1];
}

const round1 = (n: number) => Math.round(n * 10) / 10;

export function scoreFromMetrics(values: Record<MetricKey, number | null>): ScoreResult {
  let weighted = 0;
  let covered = 0;
  const parts: SubScore[] = COMPONENTS.map((c) => {
    const raw = c.compute(values);
    const usable = raw != null && !Number.isNaN(raw);
    const score = usable ? round1(interpolate(c.curve, raw)) : null;
    if (score != null) {
      weighted += score * c.weight;
      covered += c.weight;
    }
    return {
      key: c.key,
      label: c.label,
      weight: c.weight,
      input: usable && Number.isFinite(raw) ? Math.round(raw * 100) / 100 : null,
      inputLabel: c.inputLabel,
      score,
    };
  });
  const coverage = Math.round(covered * 100) / 100;
  return {
    methodVersion: METHOD_VERSION,
    // Missing components are left out and the rest re-weighted; below the
    // coverage floor there is no score at all rather than a thin one.
    score: coverage >= MIN_COVERAGE ? Math.round(weighted / covered) : null,
    coverage,
    parts,
  };
}

export function scoreCompany(data: CompanyData): ScoreResult {
  const values = Object.fromEntries(
    Object.entries(data.metrics).map(([k, m]) => [k, m.value]),
  ) as Record<MetricKey, number | null>;
  return scoreFromMetrics(values);
}

/** Plain-language names for the inputs, shared by the method page and company pages. */
export const METRIC_LABELS: Record<MetricKey, { label: string; unit: "usdm" | "pct" | "years" }> = {
  totalDebtUsdM: { label: "Total debt", unit: "usdm" },
  cashUsdM: { label: "Cash and equivalents", unit: "usdm" },
  ebitdaTtmUsdM: { label: "EBITDA, trailing twelve months", unit: "usdm" },
  interestExpenseTtmUsdM: { label: "Interest expense, trailing twelve months", unit: "usdm" },
  operatingCashFlowTtmUsdM: { label: "Operating cash flow, trailing twelve months", unit: "usdm" },
  capexTtmUsdM: { label: "Capital expenditure, trailing twelve months", unit: "usdm" },
  debtDueWithin24mUsdM: { label: "Debt maturing within 24 months", unit: "usdm" },
  contractedBacklogUsdM: { label: "Contracted backlog", unit: "usdm" },
  topCustomerRevenuePct: { label: "Largest customer, share of revenue", unit: "pct" },
  serverUsefulLifeYears: { label: "Stated useful life of servers", unit: "years" },
};
