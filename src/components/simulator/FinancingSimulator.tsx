"use client";

import Link from "next/link";
import { useId, useMemo, useState } from "react";
import { Status } from "@/components/site/Status";
import { Todo } from "@/components/site/Todo";
import {
  DEFAULTS,
  UNIT_NOUN,
  fields,
  simulate,
  type FieldSpec,
  type SimulatorInputs,
  type SimulatorMode,
} from "@/lib/simulator";
import styles from "./FinancingSimulator.module.css";

const usd = (v: number) => {
  const a = Math.abs(v);
  const s = a >= 1e9 ? `${(a / 1e9).toFixed(2)}bn` : a >= 1e6 ? `${(a / 1e6).toFixed(2)}m` : Math.round(a).toLocaleString("en-US");
  return `${v < 0 ? "−" : ""}$${s}`;
};
const pct = (v: number, dp = 0) => `${(v * 100).toFixed(dp)}%`;
const SUFFIX: Record<FieldSpec["unit"], string> = { count: "", usd: "USD", pct: "%", months: "months", years: "years" };

/**
 * Financing simulator: the visitor's assumptions in, arithmetic out.
 * Borrower-side only. It never shows a return to anyone and never states a
 * rate Munerate offers. The maths is src/lib/simulator; this is the form.
 * Nothing animates, so reduced motion needs no special case.
 */
export function FinancingSimulator({ mode }: { mode: SimulatorMode }) {
  const uid = useId();
  // Text state, so a half-typed number is never rewritten under the cursor.
  const [text, setText] = useState<Record<keyof SimulatorInputs, string>>(() => toText(DEFAULTS[mode]));
  const specs = useMemo(() => fields(mode), [mode]);
  const noun = UNIT_NOUN[mode];

  const inputs = useMemo(() => {
    const out = { ...DEFAULTS[mode] };
    for (const f of specs) {
      const v = Number(text[f.key]);
      out[f.key] = text[f.key].trim() === "" || !Number.isFinite(v) ? f.min : v;
    }
    return out;
  }, [text, specs, mode]);

  const r = useMemo(() => simulate(mode, inputs), [mode, inputs]);
  const outOfRange = (f: FieldSpec) => {
    const v = Number(text[f.key]);
    return text[f.key].trim() === "" || !Number.isFinite(v) || v < f.min || v > f.max;
  };

  const chart = useMemo(() => {
    const W = 320;
    const H = 150;
    const pad = { l: 4, r: 4, t: 8, b: 18 };
    const max = Math.max(r.assetCost, r.facility, 1);
    const n = r.schedule.length;
    const x = (m: number) => pad.l + (m / n) * (W - pad.l - pad.r);
    const y = (v: number) => pad.t + (1 - v / max) * (H - pad.t - pad.b);
    const line = (get: (i: number) => number, start: number) =>
      [`${x(0).toFixed(1)},${y(start).toFixed(1)}`, ...r.schedule.map((row, i) => `${x(row.month).toFixed(1)},${y(get(i)).toFixed(1)}`)].join(" ");
    return {
      W,
      H,
      base: H - pad.b,
      balance: line((i) => r.schedule[i]!.balance, r.facility),
      value: line((i) => r.schedule[i]!.assetValue, r.assetCost),
      x0: x(0),
      x1: x(n),
    };
  }, [r]);

  const dscrWord =
    r.dscr === null ? "" : r.dscr >= 1 ? "Operating cash covers the payment." : "Operating cash does not cover the payment.";
  const yearly = r.schedule.filter((row) => row.month % 12 === 0 || row.month === r.schedule.length);

  return (
    <section className={styles.root} aria-labelledby={`${uid}-title`}>
      <header className={styles.head}>
        <div>
          <p className="eyebrow">Financing simulator</p>
          <h3 className="h3" id={`${uid}-title`}>
            Enter your {noun.many}. See what the arithmetic says.
          </h3>
        </div>
        <Status kind="illustrative">Illustrative — not an offer or a quote</Status>
      </header>

      <div className={styles.grid}>
        <form className={styles.inputs} onSubmit={(e) => e.preventDefault()} noValidate>
          <p className={styles.legend}>Your assumptions</p>
          {specs.map((f) => {
            const id = `${uid}-${f.key}`;
            const bad = outOfRange(f);
            return (
              <div className={styles.field} key={f.key}>
                <label className="form__label" htmlFor={id}>
                  {f.label}
                </label>
                <div className={styles.inputWrap}>
                  <input
                    id={id}
                    className={`form__input num ${styles.input}`}
                    type="number"
                    inputMode="decimal"
                    min={f.min}
                    max={f.max}
                    step={f.step}
                    value={text[f.key]}
                    aria-invalid={bad || undefined}
                    aria-describedby={`${id}-hint`}
                    onChange={(e) => setText((prev) => ({ ...prev, [f.key]: e.target.value }))}
                  />
                  {SUFFIX[f.unit] ? <span className={styles.suffix}>{SUFFIX[f.unit]}</span> : null}
                </div>
                <p className="form__hint" id={`${id}-hint`}>
                  {bad ? `Enter ${f.min.toLocaleString("en-US")} to ${f.max.toLocaleString("en-US")}. Using the nearest allowed value.` : (f.hint ?? " ")}
                </p>
              </div>
            );
          })}
          <div className={styles.formFoot}>
            <button type="button" className="btn" onClick={() => setText(toText(DEFAULTS[mode]))}>
              Reset
            </button>
            <p className="form__hint">
              Starting values are round numbers, not terms: <Todo id="simulator-assumptions" />
            </p>
          </div>
        </form>

        <div className={styles.results} role="group" aria-label="Results" aria-live="polite" aria-atomic="false">
          <p className={styles.legend}>What follows from them</p>
          <dl className={styles.figures}>
            <div className={styles.big}>
              <dt>Facility size</dt>
              <dd className="num">{usd(r.facility)}</dd>
              <dd className={styles.sub}>
                {pct(r.startLtv)} of {usd(r.assetCost)} cost. The other {usd(r.ownFunds)} comes from the owner.
              </dd>
            </div>
            <div className={styles.big}>
              <dt>Monthly payment</dt>
              <dd className="num">{usd(r.payment)}</dd>
              <dd className={styles.sub}>Level payments, interest and principal, over {r.schedule.length} months.</dd>
            </div>
            <div>
              <dt>Revenue, per month</dt>
              <dd className="num">{usd(r.revenue)}</dd>
            </div>
            <div>
              <dt>Operating cost, per month</dt>
              <dd className="num">{usd(r.opex)}</dd>
            </div>
            <div>
              <dt>Operating cash, per month</dt>
              <dd className="num">{usd(r.operatingCash)}</dd>
            </div>
            <div>
              <dt>Debt service coverage</dt>
              <dd className="num">{r.dscr === null ? "—" : `${r.dscr.toFixed(2)}×`}</dd>
              <dd className={styles.sub}>{dscrWord} Operating cash ÷ payment.</dd>
            </div>
            <div>
              <dt>Utilisation needed to cover the payment</dt>
              <dd className="num">{r.breakEvenUtilisationPct === null ? "Above 100%" : `${r.breakEvenUtilisationPct.toFixed(0)}%`}</dd>
            </div>
            <div>
              <dt>Highest loan-to-value</dt>
              <dd className="num">{r.peakLtv === null ? "No value left" : pct(r.peakLtv)}</dd>
              <dd className={styles.sub}>
                {r.peakLtv === null
                  ? `The ${noun.many} are written down to nothing before the loan is repaid.`
                  : r.peakLtvMonth === 0
                    ? "At the start. It falls from there."
                    : `In month ${r.peakLtvMonth}: the ${noun.many} lose value faster than the loan is repaid.`}
              </dd>
            </div>
            <div>
              <dt>Interest over the tenor</dt>
              <dd className="num">{usd(r.totalInterest)}</dd>
              <dd className={styles.sub}>The owner&apos;s cost of borrowing at the rate assumed.</dd>
            </div>
          </dl>

          <figure className={styles.chart}>
            <svg viewBox={`0 0 ${chart.W} ${chart.H}`} role="img" aria-label={`Loan balance falls from ${usd(r.facility)} to zero over ${r.schedule.length} months. Written-down value of the ${noun.many} falls from ${usd(r.assetCost)} to ${usd(r.endAssetValue)}.`}>
              <line x1={chart.x0} x2={chart.x1} y1={chart.base} y2={chart.base} className={styles.axis} />
              <polyline points={chart.value} className={styles.valueLine} />
              <polyline points={chart.balance} className={styles.balanceLine} />
              <text x={chart.x0} y={chart.H - 4} className={styles.tick}>
                Month 0
              </text>
              <text x={chart.x1} y={chart.H - 4} className={styles.tick} textAnchor="end">
                Month {r.schedule.length}
              </text>
            </svg>
            <figcaption className={styles.key}>
              <span data-line="balance">Loan balance</span>
              <span data-line="value">
                Value of the {noun.many}, written down straight-line over {inputs.usefulLifeYears} years to {inputs.residualPct}%
              </span>
            </figcaption>
          </figure>

          <details className={styles.schedule}>
            <summary>Year-end figures</summary>
            <div className="table-scroll">
              <table className={`kv ${styles.table}`}>
                <thead>
                  <tr>
                    <th scope="col">Month</th>
                    <th scope="col">Loan balance</th>
                    <th scope="col">Value</th>
                    <th scope="col">Loan-to-value</th>
                  </tr>
                </thead>
                <tbody>
                  {yearly.map((row) => (
                    <tr key={row.month}>
                      <th scope="row" className="num">
                        {row.month}
                      </th>
                      <td className="num">{usd(row.balance)}</td>
                      <td className="num">{usd(row.assetValue)}</td>
                      <td className="num">{row.ltv === null ? "—" : pct(row.ltv)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
        </div>
      </div>

      <footer className={styles.foot}>
        <p className="small muted">
          This is arithmetic on the numbers you entered. It is not an offer, a quote or a commitment to finance, and it
          says nothing about what a lender would agree to. Munerate does not lend.
        </p>
        <Link className="btn btn--primary" href="/access/owners">
          Get your fleet or cluster financed
        </Link>
      </footer>
    </section>
  );
}

function toText(i: SimulatorInputs): Record<keyof SimulatorInputs, string> {
  return Object.fromEntries(Object.entries(i).map(([k, v]) => [k, String(v)])) as Record<keyof SimulatorInputs, string>;
}
