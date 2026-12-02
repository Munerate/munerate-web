// Run: npx esbuild src/lib/research/tests/core.test.mjs --bundle --platform=node --format=esm --outfile=<tmp>/core.test.mjs && node --test <tmp>/core.test.mjs
import assert from "node:assert/strict";
import { test } from "node:test";
import { COMPONENTS, interpolate, scoreFromMetrics, MIN_COVERAGE } from "../score";
import { citationProblem, normalise, textProblem, validate } from "../validate";
import { diffCompany } from "../diff";

const none = {
  totalDebtUsdM: null, cashUsdM: null, ebitdaTtmUsdM: null, interestExpenseTtmUsdM: null,
  operatingCashFlowTtmUsdM: null, capexTtmUsdM: null, debtDueWithin24mUsdM: null,
  contractedBacklogUsdM: null, topCustomerRevenuePct: null, serverUsefulLifeYears: null,
};

test("weights sum to 1", () => {
  assert.equal(Math.round(COMPONENTS.reduce((s, c) => s + c.weight, 0) * 1000), 1000);
});

test("curves are monotonic and bounded 0..100", () => {
  for (const c of COMPONENTS) {
    const xs = c.curve.map((p) => p[0]);
    assert.deepEqual(xs, [...xs].sort((a, b) => a - b), c.key);
    for (const [, y] of c.curve) assert.ok(y >= 0 && y <= 100);
    const ys = c.curve.map((p) => p[1]);
    const up = ys.every((y, i) => i === 0 || y >= ys[i - 1]);
    const down = ys.every((y, i) => i === 0 || y <= ys[i - 1]);
    assert.ok(up || down, `${c.key} monotonic`);
  }
});

test("interpolate clamps and is linear between anchors", () => {
  const curve = [[0, 0], [10, 100]];
  assert.equal(interpolate(curve, -5), 0);
  assert.equal(interpolate(curve, 50), 100);
  assert.equal(interpolate(curve, 2.5), 25);
});

test("no inputs: no score", () => {
  const r = scoreFromMetrics(none);
  assert.equal(r.score, null);
  assert.equal(r.coverage, 0);
});

test("strong and weak profiles land where expected, deterministically", () => {
  const strong = { totalDebtUsdM: 1000, cashUsdM: 2000, ebitdaTtmUsdM: 3000, interestExpenseTtmUsdM: 50,
    operatingCashFlowTtmUsdM: 2500, capexTtmUsdM: 1000, debtDueWithin24mUsdM: 0, contractedBacklogUsdM: 5000,
    topCustomerRevenuePct: 8, serverUsefulLifeYears: 4 };
  const weak = { totalDebtUsdM: 10000, cashUsdM: 500, ebitdaTtmUsdM: 900, interestExpenseTtmUsdM: 800,
    operatingCashFlowTtmUsdM: 300, capexTtmUsdM: 6000, debtDueWithin24mUsdM: 4000, contractedBacklogUsdM: 1000,
    topCustomerRevenuePct: 70, serverUsefulLifeYears: 8 };
  const a = scoreFromMetrics(strong), b = scoreFromMetrics(weak);
  assert.equal(a.score, 100);
  assert.equal(a.coverage, 1);
  assert.ok(b.score < 15, `weak scored ${b.score}`);
  assert.deepEqual(scoreFromMetrics(strong), a);
});

test("missing inputs re-weight; below the floor there is no score", () => {
  const some = { ...none, topCustomerRevenuePct: 25, serverUsefulLifeYears: 6 };
  const r = scoreFromMetrics(some);
  assert.equal(r.coverage, 0.25);
  assert.ok(r.coverage < MIN_COVERAGE);
  assert.equal(r.score, null);
  assert.equal(r.parts.find((p) => p.key === "concentration").score, 70);
});

test("edge cases: negative EBITDA, zero interest, net cash", () => {
  const r = scoreFromMetrics({ ...none, totalDebtUsdM: 500, cashUsdM: 100, ebitdaTtmUsdM: -50, interestExpenseTtmUsdM: 0 });
  assert.equal(r.parts.find((p) => p.key === "leverage").score, 0);
  const r2 = scoreFromMetrics({ ...none, totalDebtUsdM: 100, cashUsdM: 500, ebitdaTtmUsdM: 50, interestExpenseTtmUsdM: 0 });
  assert.equal(r2.parts.find((p) => p.key === "leverage").score, 100);
  assert.equal(r2.parts.find((p) => p.key === "interest-cover").score, 100);
});

const good = { url: "https://www.sec.gov/Archives/edgar/data/1/x.htm", title: "Form 10-Q", date: "2026-10-30",
  quote: "Total debt outstanding was $1,000 million as of September 30, 2026." };
const today = new Date("2026-12-02");

test("citation rules", () => {
  assert.equal(citationProblem(good, today), null);
  assert.match(citationProblem({ ...good, url: "http://sec.gov/x" }, today), /https/);
  assert.match(citationProblem({ ...good, url: "https://www.reddit.com/r/x" }, today), /not accepted/);
  assert.match(citationProblem({ ...good, date: "" }, today), /date/);
  assert.match(citationProblem({ ...good, date: "2027-06-01" }, today), /future/);
  assert.match(citationProblem({ ...good, quote: "short" }, today), /quote/);
  assert.match(citationProblem({ ...good, url: "not a url" }, today), /link/);
});

test("advice, return and individual language is caught; neutral text is not", () => {
  for (const bad of [
    "Investors should avoid the stock.", "We recommend selling.", "It carries a buy rating from brokers.",
    "The price target is $40.", "Expected returns are high.", "This is a buy, sell or hold decision.",
    "CEO Jane Example said demand is strong.", "Mr. Example disagreed.", "John Example, the company's CFO, signed it.",
    "The stock is rated outperform.", "The company will default next year.",
  ]) assert.ok(textProblem(bad), bad);
  for (const ok of [
    "The company holds $2.1bn of cash.", "The term loan matures in 2030 and is secured on GPU servers.",
    "The agency's method treats contracted revenue as equivalent to earned revenue.",
    "Servers are depreciated over six years.", "One customer accounted for 62% of revenue.",
  ]) assert.equal(textProblem(ok), null, ok);
});

const metric = (value) => ({ value, cites: value == null ? [] : [good] });
const base = () => ({
  asOf: "2026-09-30",
  summary: [{ text: "Total debt was $1,000 million.", cites: [good] }],
  maturities: [], concentration: [], depreciation: [], ratingsView: [], ratings: [],
  debt: [{ name: "Term Loan B", type: "secured_term_loan", principalUsdM: 1000, rate: "SOFR + 4.00%",
    maturity: "2030-05-01", secured: true, floating: true, notes: "", cites: [good] }],
  metrics: Object.fromEntries(Object.keys(none).map((k) => [k, metric(k === "totalDebtUsdM" ? 1000 : null)])),
});

test("validate strips uncited and rule-breaking claims and reports each", () => {
  const d = base();
  d.summary.push({ text: "Leverage is high.", cites: [] });
  d.summary.push({ text: "Investors should sell.", cites: [good] });
  d.debt.push({ ...d.debt[0], name: "Mystery notes", cites: [] });
  d.metrics.cashUsdM = { value: 50, cites: [] };
  d.metrics.topCustomerRevenuePct = { value: 140, cites: [good] };
  d.ratings.push({ agency: "Example Ratings", rating: "BB", outlook: null, subject: "Issuer", date: "2026-08-01", cites: [] });
  const v = validate(d, today);
  assert.equal(v.usable, true);
  assert.equal(v.data.summary.length, 1);
  assert.equal(v.data.debt.length, 1);
  assert.equal(v.data.metrics.cashUsdM.value, null);
  assert.equal(v.data.metrics.topCustomerRevenuePct.value, null);
  assert.equal(v.data.ratings.length, 0);
  assert.equal(v.issues.filter((i) => i.level === "error").length, 6);
});

test("a draft with nothing sound left is not usable", () => {
  const d = base();
  d.summary = [{ text: "Nothing cited.", cites: [] }];
  assert.equal(validate(d, today).usable, false);
});

test("unverified quotes and unfamiliar hosts are warnings, not removals", () => {
  const d = base();
  d.summary[0].cites = [{ ...good, url: "https://investors.example.com/q3", verified: "no" }];
  const v = validate(d, today);
  assert.equal(v.data.summary.length, 1);
  assert.equal(v.issues.filter((i) => i.level === "warning").length, 2);
});

test("normalise coerces junk without throwing", () => {
  const n = normalise({ asOf: 5, summary: "x", debt: [{ name: "A", type: "nonsense", principalUsdM: "1" }], metrics: null });
  assert.equal(n.asOf, "");
  assert.deepEqual(n.summary, []);
  assert.equal(n.debt[0].type, "other");
  assert.equal(n.debt[0].principalUsdM, null);
  assert.equal(n.metrics.totalDebtUsdM.value, null);
  assert.equal(validate(n, today).usable, false);
});

test("diff describes changes in plain sentences", () => {
  const a = base(), b = base();
  const sa = scoreFromMetrics(none), sb = scoreFromMetrics(none);
  assert.deepEqual(diffCompany(null, { data: b, score: sb }), ["First published page for this company."]);
  assert.match(diffCompany({ data: a, score: sa }, { data: b, score: sb })[0], /No change/);
  b.metrics.totalDebtUsdM = metric(1500);
  b.debt[0].maturity = "2031-05-01";
  b.debt.push({ ...b.debt[0], name: "Senior Notes 2032", principalUsdM: 500 });
  const d = diffCompany({ data: a, score: sa }, { data: b, score: sb });
  assert.ok(d.some((l) => /Total debt: \$1\.0bn → \$1\.5bn/.test(l)), d.join("|"));
  assert.ok(d.some((l) => /Term Loan B: maturity 2030-05-01 → 2031-05-01/.test(l)));
  assert.ok(d.some((l) => /New instrument: Senior Notes 2032/.test(l)));
});
