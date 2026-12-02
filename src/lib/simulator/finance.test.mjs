// Run: node --test src/lib/simulator/
import test from "node:test";
import assert from "node:assert/strict";
import { DEFAULTS, assetValueAt, fields, payment, sanitise, simulate } from "./finance.ts";

const near = (a, b, eps = 0.01) => assert.ok(Math.abs(a - b) < eps, `${a} vs ${b}`);

test("payment: zero rate is principal over months", () => near(payment(1200, 0, 12), 100));
test("payment: known annuity (100k, 12%, 12m)", () => near(payment(100_000, 12, 12), 8884.88));

test("the schedule amortises to zero and interest reconciles", () => {
  for (const mode of ["compute", "robots"]) {
    const r = simulate(mode, DEFAULTS[mode]);
    const last = r.schedule.at(-1);
    near(last.balance, 0, 0.5);
    near(r.payment * r.schedule.length, r.facility + r.totalInterest, 0.5);
    near(r.schedule.reduce((a, m) => a + m.principal, 0), r.facility, 0.5);
  }
});

test("compute defaults: headline arithmetic", () => {
  const r = simulate("compute", DEFAULTS.compute);
  assert.equal(r.assetCost, 3_000_000);
  assert.equal(r.facility, 1_800_000);
  assert.equal(r.ownFunds, 1_200_000);
  assert.equal(r.revenue, 105_000);
  assert.equal(r.opex, 30_000);
  assert.equal(r.operatingCash, 75_000);
  near(r.dscr, 75_000 / r.payment, 1e-9);
  near(r.startLtv, 0.6, 1e-9);
});

test("break-even utilisation gives a coverage of exactly 1", () => {
  const r = simulate("compute", DEFAULTS.compute);
  const at = simulate("compute", { ...DEFAULTS.compute, utilisationPct: r.breakEvenUtilisationPct });
  near(at.dscr, 1, 1e-6);
});

test("break-even is null when even full utilisation cannot cover", () => {
  const r = simulate("compute", { ...DEFAULTS.compute, revenuePerUnit: 100 });
  assert.equal(r.breakEvenUtilisationPct, null);
  assert.ok(r.dscr < 1);
});

test("asset value: straight line to the residual, then flat", () => {
  near(assetValueAt(1000, 0, 5, 10), 1000);
  near(assetValueAt(1000, 30, 5, 10), 550);
  near(assetValueAt(1000, 60, 5, 10), 100);
  near(assetValueAt(1000, 90, 5, 10), 100);
});

test("LTV can rise above its start when the machines depreciate faster than the loan", () => {
  const r = simulate("compute", { ...DEFAULTS.compute, usefulLifeYears: 1, residualPct: 5, tenorMonths: 36, advanceRatePct: 80 });
  assert.ok(r.peakLtv > r.startLtv);
  assert.ok(r.peakLtvMonth > 0);
});

test("fully written-down machines give a null LTV, not Infinity", () => {
  const r = simulate("robots", { ...DEFAULTS.robots, usefulLifeYears: 1, residualPct: 0, tenorMonths: 36 });
  assert.equal(r.peakLtv, null);
  assert.ok(r.schedule.every((m) => m.ltv === null || Number.isFinite(m.ltv)));
});

test("sanitise clamps and survives junk", () => {
  const s = sanitise("compute", { ...DEFAULTS.compute, units: -5, utilisationPct: 400, ratePct: NaN, tenorMonths: 12.6 });
  assert.equal(s.units, 1);
  assert.equal(s.utilisationPct, 100);
  assert.equal(s.ratePct, 0);
  assert.equal(s.tenorMonths, 13);
  const r = simulate("compute", { ...DEFAULTS.compute, ratePct: NaN, units: Infinity });
  assert.ok(Number.isFinite(r.payment));
});

test("every field has a default inside its range", () => {
  for (const mode of ["compute", "robots"])
    for (const f of fields(mode)) assert.ok(DEFAULTS[mode][f.key] >= f.min && DEFAULTS[mode][f.key] <= f.max);
});
