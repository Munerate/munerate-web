/**
 * Financing simulator — borrower-side arithmetic only.
 *
 * Every number in is the visitor's own assumption; every number out is
 * plain arithmetic on those inputs. Nothing here is a rate Munerate
 * offers, a quote, or a return to anyone. Pure, no imports.
 */

export type SimulatorMode = "compute" | "robots";

export interface SimulatorInputs {
  /** Number of machines. */
  units: number;
  /** Purchase cost per machine, USD. */
  costPerUnit: number;
  /** Contracted revenue per machine per month at full utilisation, USD. */
  revenuePerUnit: number;
  /** Share of the time the machines are earning, 0–100. */
  utilisationPct: number;
  /** Operating cost per machine per month, USD. */
  opexPerUnit: number;
  /** Share of purchase cost that is financed, 0–100. */
  advanceRatePct: number;
  /** Months. */
  tenorMonths: number;
  /** Annual interest rate assumed, percent. */
  ratePct: number;
  /** Years over which a machine is written down, straight line. */
  usefulLifeYears: number;
  /** Value left at the end of that life, as a share of cost, 0–100. */
  residualPct: number;
}

export interface FieldSpec {
  key: keyof SimulatorInputs;
  label: string;
  unit: "count" | "usd" | "pct" | "months" | "years";
  min: number;
  max: number;
  step: number;
  hint?: string;
}

/** Starting values: neutral round numbers, not terms. See TODO "simulator-assumptions". */
export const DEFAULTS: Record<SimulatorMode, SimulatorInputs> = {
  compute: {
    units: 100,
    costPerUnit: 30_000,
    revenuePerUnit: 1_500,
    utilisationPct: 70,
    opexPerUnit: 300,
    advanceRatePct: 60,
    tenorMonths: 36,
    ratePct: 10,
    usefulLifeYears: 5,
    residualPct: 10,
  },
  robots: {
    units: 20,
    costPerUnit: 25_000,
    revenuePerUnit: 2_000,
    utilisationPct: 70,
    opexPerUnit: 400,
    advanceRatePct: 50,
    tenorMonths: 36,
    ratePct: 10,
    usefulLifeYears: 5,
    residualPct: 10,
  },
};

export const UNIT_NOUN: Record<SimulatorMode, { one: string; many: string }> = {
  compute: { one: "GPU", many: "GPUs" },
  robots: { one: "robot", many: "robots" },
};

export function fields(mode: SimulatorMode): FieldSpec[] {
  const noun = UNIT_NOUN[mode];
  return [
    { key: "units", label: `Number of ${noun.many}`, unit: "count", min: 1, max: 100_000, step: 1 },
    { key: "costPerUnit", label: `Cost per ${noun.one}`, unit: "usd", min: 100, max: 5_000_000, step: 100 },
    {
      key: "revenuePerUnit",
      label: `Contracted revenue per ${noun.one}, per month`,
      unit: "usd",
      min: 0,
      max: 1_000_000,
      step: 50,
      hint: "At full utilisation.",
    },
    { key: "utilisationPct", label: "Utilisation", unit: "pct", min: 0, max: 100, step: 1 },
    { key: "opexPerUnit", label: `Operating cost per ${noun.one}, per month`, unit: "usd", min: 0, max: 1_000_000, step: 50 },
    { key: "advanceRatePct", label: "Advance rate", unit: "pct", min: 1, max: 100, step: 1, hint: "Share of cost financed." },
    { key: "tenorMonths", label: "Tenor", unit: "months", min: 3, max: 120, step: 1 },
    { key: "ratePct", label: "Interest rate, per year", unit: "pct", min: 0, max: 40, step: 0.25, hint: "Your assumption." },
    { key: "usefulLifeYears", label: "Written down over", unit: "years", min: 1, max: 15, step: 1, hint: "Straight line." },
    { key: "residualPct", label: "Value left at the end of that life", unit: "pct", min: 0, max: 90, step: 1 },
  ];
}

/** Clamp every input to its field's range; non-numbers fall back to the minimum. */
export function sanitise(mode: SimulatorMode, raw: SimulatorInputs): SimulatorInputs {
  const out = { ...raw };
  for (const f of fields(mode)) {
    const v = Number(raw[f.key]);
    out[f.key] = Number.isFinite(v) ? Math.max(f.min, Math.min(f.max, v)) : f.min;
  }
  out.units = Math.round(out.units);
  out.tenorMonths = Math.round(out.tenorMonths);
  return out;
}

export interface MonthRow {
  month: number;
  /** Loan balance after this month's payment. */
  balance: number;
  /** Written-down value of the machines at the end of this month. */
  assetValue: number;
  /** balance ÷ assetValue; null when the machines are written down to nothing. */
  ltv: number | null;
  interest: number;
  principal: number;
}

export interface SimulatorResult {
  assetCost: number;
  facility: number;
  /** What the owner funds from elsewhere. */
  ownFunds: number;
  payment: number;
  revenue: number;
  opex: number;
  /** Revenue less operating cost, per month. */
  operatingCash: number;
  /** operatingCash ÷ payment; null if there is no payment. */
  dscr: number | null;
  /** Utilisation at which operating cash exactly covers the payment; null if never (within 0–100%). */
  breakEvenUtilisationPct: number | null;
  /** Total interest over the tenor: the cost of borrowing on these assumptions. */
  totalInterest: number;
  startLtv: number;
  peakLtv: number | null;
  peakLtvMonth: number;
  endAssetValue: number;
  schedule: MonthRow[];
}

/** Level monthly payment on an amortising loan. */
export function payment(principal: number, ratePct: number, months: number): number {
  if (months <= 0) return 0;
  const r = ratePct / 100 / 12;
  return r === 0 ? principal / months : (principal * r) / (1 - Math.pow(1 + r, -months));
}

/** Straight-line value after `month` months, never below the residual. */
export function assetValueAt(cost: number, month: number, usefulLifeYears: number, residualPct: number): number {
  const life = usefulLifeYears * 12;
  const residual = cost * (residualPct / 100);
  if (life <= 0) return residual;
  return Math.max(residual, cost - ((cost - residual) * month) / life);
}

export function simulate(mode: SimulatorMode, raw: SimulatorInputs): SimulatorResult {
  const i = sanitise(mode, raw);
  const assetCost = i.units * i.costPerUnit;
  const facility = assetCost * (i.advanceRatePct / 100);
  const pmt = payment(facility, i.ratePct, i.tenorMonths);
  const fullRevenue = i.units * i.revenuePerUnit;
  const revenue = fullRevenue * (i.utilisationPct / 100);
  const opex = i.units * i.opexPerUnit;
  const operatingCash = revenue - opex;
  const r = i.ratePct / 100 / 12;

  const schedule: MonthRow[] = [];
  let balance = facility;
  let totalInterest = 0;
  const startLtv = assetCost > 0 ? facility / assetCost : 0;
  let peakLtv: number | null = startLtv;
  let peakLtvMonth = 0;
  for (let m = 1; m <= i.tenorMonths; m++) {
    const interest = balance * r;
    const principal = Math.min(balance, pmt - interest);
    balance = Math.max(0, balance - principal);
    totalInterest += interest;
    const assetValue = assetValueAt(assetCost, m, i.usefulLifeYears, i.residualPct);
    const ltv = assetValue > 0 ? balance / assetValue : balance > 0 ? null : 0;
    if (ltv === null) {
      peakLtv = null;
      peakLtvMonth = m;
    } else if (peakLtv !== null && ltv > peakLtv) {
      peakLtv = ltv;
      peakLtvMonth = m;
    }
    schedule.push({ month: m, balance, assetValue, ltv, interest, principal });
  }

  const breakEven = fullRevenue > 0 ? ((pmt + opex) / fullRevenue) * 100 : null;
  return {
    assetCost,
    facility,
    ownFunds: assetCost - facility,
    payment: pmt,
    revenue,
    opex,
    operatingCash,
    dscr: pmt > 0 ? operatingCash / pmt : null,
    breakEvenUtilisationPct: breakEven !== null && breakEven <= 100 ? breakEven : null,
    totalInterest,
    startLtv,
    peakLtv,
    peakLtvMonth,
    endAssetValue: assetValueAt(assetCost, i.tenorMonths, i.usefulLifeYears, i.residualPct),
    schedule,
  };
}
