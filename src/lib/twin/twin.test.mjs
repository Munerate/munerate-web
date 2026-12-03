// Run: node --test src/lib/twin/twin.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import {
  LINE, MODELS, CREDIT_ASSUMPTIONS, VALUE_ASSUMPTIONS, SHIFT_MINUTES, FAULT_MINUTES, TWIN_METHOD,
  initialLine, valueCell, valueLine, credit, insure, payment, applyFault, setShifts, ageOneYear, simulateShift, headline, modelOf,
} from "./twin.ts";

test("the example line has ten cells and every cell a record", () => {
  const s = initialLine();
  assert.equal(LINE.length, 10);
  assert.deepEqual(s.cells.map((c) => c.id), LINE.map((c) => c.id));
});

test("a new, unused, perfect cell is worth its replacement cost", () => {
  const v = valueCell({ id: "c5", ageYears: 0, hoursRun: 0, condition: 1, stopsPer1000h: 0, correctiveEvents: 0 });
  assert.equal(v.value, MODELS.sixaxis.replacementCost);
});

test("value never falls below the floor, and never rises with age, hours or wear", () => {
  const old = valueCell({ id: "c5", ageYears: 40, hoursRun: 200_000, condition: 0, stopsPer1000h: 9, correctiveEvents: 9 });
  assert.equal(old.value, MODELS.sixaxis.replacementCost * VALUE_ASSUMPTIONS.floorShare);
  assert.ok(old.atFloor);
  const base = { id: "c5", ageYears: 3, hoursRun: 6000, condition: 0.9, stopsPer1000h: 1, correctiveEvents: 1 };
  const v = valueCell(base).value;
  assert.ok(valueCell({ ...base, ageYears: 4 }).value < v);
  assert.ok(valueCell({ ...base, hoursRun: 9000 }).value < v);
  assert.ok(valueCell({ ...base, condition: 0.6 }).value < v);
});

test("a cell alone in its stage carries the whole flow; a doubled cell carries less than half", () => {
  const s = initialLine();
  const v = valueLine(s).byId;
  assert.equal(v.get("c4").flowShare, 1);
  assert.ok(v.get("c5").flowShare < 0.5 && v.get("c5").flowShare > 0.3);
  assert.equal(v.get("c5").peers, 1);
});

test("the line total is the sum of its cells", () => {
  const l = valueLine(initialLine());
  assert.ok(Math.abs(l.total - l.cells.reduce((a, c) => a + c.value, 0)) < 1e-6);
  assert.ok(l.total < l.replacement);
});

test("payment: zero rate is straight division, and the loan amortises", () => {
  assert.equal(payment(1200, 0, 12), 100);
  const p = payment(100_000, 9.5, 60);
  let bal = 100_000;
  for (let i = 0; i < 60; i++) bal = bal * (1 + 0.095 / 12) - p;
  assert.ok(Math.abs(bal) < 1e-6);
});

test("the facility is the smaller limit and is covered at least to the floor", () => {
  const c = credit(initialLine());
  assert.equal(c.facility, Math.min(c.collateralCap, c.cashFlowCap));
  assert.ok(c.coverage >= CREDIT_ASSUMPTIONS.dscrFloor - 1e-9);
  const tight = credit(initialLine(), { advanceRate: 1, ratePct: 30, tenorMonths: 12 });
  assert.equal(tight.binding, "cash flow");
  assert.ok(Math.abs(tight.coverage - CREDIT_ASSUMPTIONS.dscrFloor) < 1e-9);
});

test("a higher advance rate never lowers the facility", () => {
  const s = initialLine();
  let last = 0;
  for (const a of [0.2, 0.4, 0.6, 0.8]) {
    const f = credit(s, { ...CREDIT_ASSUMPTIONS, advanceRate: a }).facility;
    assert.ok(f >= last);
    last = f;
  }
});

test("a fault lowers the robot's value and raises the premium", () => {
  const s = initialLine();
  const f = applyFault(s, "c7");
  assert.ok(valueLine(f).byId.get("c7").value < valueLine(s).byId.get("c7").value);
  assert.ok(insure(f).premium > insure(s).premium);
  assert.equal(f.cells.find((c) => c.id === "c7").correctiveEvents, s.cells.find((c) => c.id === "c7").correctiveEvents + 1);
  // other robots' records are untouched
  assert.deepEqual(f.cells.find((c) => c.id === "c2"), s.cells.find((c) => c.id === "c2"));
});

test("a second shift doubles the margin and the expected breakdowns", () => {
  const one = initialLine();
  const two = setShifts(one, 2);
  assert.equal(credit(two).marginYear, credit(one).marginYear * 2);
  assert.ok(Math.abs(insure(two).expectedBreakdowns - insure(one).expectedBreakdowns * 2) < 1e-9);
  assert.ok(insure(two).premium > insure(one).premium);
});

test("a year lowers the line's value", () => {
  const s = initialLine();
  const a = ageOneYear(s);
  assert.ok(valueLine(a).total < valueLine(s).total);
  assert.equal(a.cells[0].ageYears, s.cells[0].ageYears + 1);
  assert.equal(a.yearsAdded, 1);
});

test("record factors stay inside their band", () => {
  let s = initialLine();
  for (let i = 0; i < 12; i++) s = applyFault(s, "c4");
  for (const c of insure(s).cells) assert.ok(c.factor >= 0.7 && c.factor <= 3);
});

test("the shift: a clean run makes close to a full shift of parts", () => {
  const sh = simulateShift();
  assert.equal(sh.parts.length, SHIFT_MINUTES + 1);
  const full = (150 / 60) * SHIFT_MINUTES;
  assert.ok(sh.parts.at(-1) > full * 0.94 && sh.parts.at(-1) < full);
});

test("the shift: a fault on a single cell stops the line, on a doubled cell slows it", () => {
  const single = simulateShift([{ t: 100, id: "c4" }]);
  assert.equal(single.flow[120], 0);
  assert.equal(single.status[120][LINE.findIndex((c) => c.id === "c4")], "fault");
  assert.equal(single.status[120][0], "idle");
  assert.equal(single.flow[100 + FAULT_MINUTES], 1);
  const doubled = simulateShift([{ t: 100, id: "c5" }]);
  assert.ok(doubled.flow[120] > 0.5 && doubled.flow[120] < 1);
  assert.ok(doubled.parts.at(-1) > single.parts.at(-1));
});

test("headline agrees with its parts, and the method is described", () => {
  const s = initialLine();
  const h = headline(s);
  assert.equal(h.value, valueLine(s).total);
  assert.equal(h.facility, credit(s).facility);
  assert.equal(h.premium, insure(s).premium);
  assert.ok(TWIN_METHOD.summary.length > 40 && TWIN_METHOD.steps.length >= 6);
  assert.ok(modelOf("c1").label.length > 0);
});
