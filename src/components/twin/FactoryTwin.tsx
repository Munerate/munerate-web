"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Status } from "@/components/site/Status";
import {
  BREAK,
  CREDIT_ASSUMPTIONS,
  INSURANCE_ASSUMPTIONS,
  LINE,
  LINE_ASSUMPTIONS,
  MODELS,
  SHIFT_MINUTES,
  ageOneYear,
  applyFault,
  credit,
  headline,
  initialLine,
  insure,
  setShifts,
  simulateShift,
  specOf,
  valueLine,
  type CellStatus,
  type CreditInputs,
  type Headline,
  type LineState,
  type RobotType,
  type ShiftFault,
} from "@/lib/twin";
import type { MachineStage } from "@/lib/machines";
import styles from "./FactoryTwin.module.css";

/** Shift minutes per second of playback: the whole shift in 40 s. */
const SPEED = 12;
const TENORS = [36, 48, 60, 84];
/** How long the finished shift is held before the example loop starts again. */
const HOLD_MS = 2600;
/**
 * The example loop's one scripted event: a fault part-way through the shift,
 * on a robot that is alone in its stage one time round and on a doubled one
 * the next, so both outcomes are seen without touching anything.
 */
const SCRIPT = { minute: 150, cells: ["c4", "c5"] } as const;

interface Anchor {
  id: string;
  x: number;
  y: number;
}

const clock = (m: number) => `${Math.floor(m / 60)}h ${String(Math.round(m) % 60).padStart(2, "0")}m`;
const full = (n: number) => `$${Math.round(n).toLocaleString("en-US")}`;
const short = (n: number) => (n >= 1e6 ? `$${(n / 1e6).toFixed(2)}m` : n >= 10_000 ? `$${Math.round(n / 1000)}k` : full(n));
const pct = (n: number, d = 0) => `${(n * 100).toFixed(d)}%`;
const delta = (n: number) => (Math.abs(n) < 0.5 ? "±$0" : `${n > 0 ? "+" : "−"}${full(Math.abs(n))}`);
const sign = (n: number) => (Math.abs(n) < 0.5 ? "flat" : n > 0 ? "up" : "down");

// ---------------------------------------------------------------- the plan

const PLAN = { w: 300, h: 196, top: 64, bottom: 176, box: { w: 46, h: 38 } } as const;
const COLS = [40, 108, 176, 244];
/** The conveyor: left to right along the top, round the end, and back. */
const BELT = `M6 ${PLAN.top}H276Q290 ${PLAN.top} 290 ${PLAN.top + 14}V${PLAN.bottom - 14}Q290 ${PLAN.bottom} 276 ${PLAN.bottom}H6`;

/** Where each cell's box sits: singles above the belt, doubled cells either side of it. */
const PLACES = (() => {
  const out = new Map<string, { x: number; y: number }>();
  const stages = [...new Set(LINE.map((c) => c.stage))];
  stages.forEach((stage, i) => {
    const top = i < 4;
    const cx = top ? COLS[i]! : COLS[7 - i]!;
    const beltY = top ? PLAN.top : PLAN.bottom;
    const cells = LINE.filter((c) => c.stage === stage);
    cells.forEach((c, k) => {
      const above = k === 0;
      out.set(c.id, { x: cx - PLAN.box.w / 2, y: above ? beltY - 6 - PLAN.box.h : beltY + 6 });
    });
  });
  return out;
})();

/** One small engraved figure per generic robot type, drawn about (0, 0). */
function Glyph({ type }: { type: RobotType }) {
  switch (type) {
    case "sixaxis":
      return (
        <>
          <path d="M-7 8H1M-3 8V3L3 -4L8 0M8 0l2 -2M8 0l2 2" />
          <circle cx="-3" cy="3" r="1.6" />
          <circle cx="3" cy="-4" r="1.6" />
        </>
      );
    case "scara":
      return (
        <>
          <path d="M-9 8H-3M-6 8V-5H8V1" />
          <circle cx="-6" cy="-5" r="1.6" />
          <circle cx="2" cy="-5" r="1.6" />
        </>
      );
    case "cobot":
      return (
        <>
          <path d="M-9 8H-3M-6 8V2Q-6 -5 1 -5Q7 -5 7 1" />
          <circle cx="-6" cy="2" r="1.8" />
          <circle cx="1" cy="-5" r="1.8" />
          <circle cx="7" cy="1" r="1.8" />
        </>
      );
    case "gantry":
      return (
        <>
          <path d="M-9 8V-6H9V8M-9 -2H9M0 1V5" />
          <rect x="-2.5" y="-4" width="5" height="5" />
        </>
      );
    default:
      return (
        <>
          <path d="M-8 8H8M-6 8V-7H6V8M0 -7V0" />
          <rect x="-3" y="0" width="6" height="3" />
        </>
      );
  }
}

interface LogEntry {
  n: number;
  at: number;
  label: string;
  d: Headline;
}

const STATUS_WORD: Record<CellStatus, string> = { working: "working", idle: "waiting", fault: "down with a fault" };

/**
 * A playable factory twin: one example line, a dollar value on every robot,
 * the financing the line supports and an indicative insurance view. All the
 * figures come from the pure functions in src/lib/twin; this component plays
 * a minute cursor over a replayed shift and lets the visitor disturb the line.
 *
 * The line is drawn as a working 3D plate (src/lib/machines, scene "line")
 * that is told the twin's state; the flat plan is kept as the fallback for
 * reduced motion and for browsers without WebGL2, so nothing is lost.
 *
 * It plays by itself when it scrolls into view, loops, and once per loop
 * shows a fault and its consequences; pausing, scrubbing or any other
 * control hands it to the visitor until they press play again.
 *
 * Reduced motion: nothing auto-plays, the plan is the flat one, the scrubber
 * and step buttons reach every state, and every change is written out as
 * text.
 */
export function FactoryTwin() {
  const [line, setLine] = useState<LineState>(initialLine);
  const [faults, setFaults] = useState<ShiftFault[]>([]);
  const [selected, setSelected] = useState("c5");
  const [inputs, setInputs] = useState<CreditInputs>({ ...CREDIT_ASSUMPTIONS });
  const [log, setLog] = useState<LogEntry[]>([]);
  const [t, setT] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [reduced, setReduced] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const visible = useRef(true);
  const serial = useRef(0);
  // The 3D line.
  const stageBox = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stageRef = useRef<MachineStage | null>(null);
  const [stageOn, setStageOn] = useState(false);
  const [anchors, setAnchors] = useState<Anchor[]>([]);
  const [inView, setInView] = useState(false);
  // The example loop: on until the visitor takes a control.
  const [auto, setAuto] = useState(true);
  const loops = useRef(0);
  const scripted = useRef(false);

  const m = Math.max(0, Math.min(SHIFT_MINUTES, Math.floor(t)));
  const ended = m >= SHIFT_MINUTES;

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => {
      setReduced(mq.matches);
      if (mq.matches) setPlaying(false);
    };
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([entry]) => {
        visible.current = !!entry?.isIntersecting;
        setInView(!!entry?.isIntersecting && entry.intersectionRatio > 0.2);
      },
      { threshold: [0, 0.2, 0.4] },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  // The 3D line: loaded when the instrument nears the viewport, and only
  // when motion is allowed.
  useEffect(() => {
    const box = stageBox.current;
    const canvas = canvasRef.current;
    if (reduced || !box || !canvas) return;
    let dead = false;
    let stage: MachineStage | null = null;
    let themes: MutationObserver | null = null;
    const measure = () => stage && setAnchors(stage.lineAnchors().map((a) => ({ id: a.id, x: a.x, y: a.y })));
    const onVisibility = () => stage?.setActive(visible.current && document.visibilityState !== "hidden");
    const near = new IntersectionObserver(
      (entries) => {
        const on = entries.some((e) => e.isIntersecting);
        if (on && !stage)
          void import("@/lib/machines").then((lib) => {
            if (dead || stage) return;
            stage = lib.createMachineStage(canvas, { scene: "line", motion: 1, colors: lib.paletteFromCss(box) });
            if (!stage) return; // no WebGL2: the flat plan stays
            stageRef.current = stage;
            themes = new MutationObserver(() => stage?.setPalette(lib.paletteFromCss(box)));
            themes.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
            setStageOn(true);
            measure();
          });
        stage?.setActive(on && document.visibilityState !== "hidden");
      },
      { rootMargin: "300px 0px" },
    );
    near.observe(box);
    const ro = new ResizeObserver(() => requestAnimationFrame(measure));
    ro.observe(box);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      dead = true;
      near.disconnect();
      ro.disconnect();
      themes?.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
      stage?.destroy();
      stageRef.current = null;
      setStageOn(false);
    };
  }, [reduced]);

  useEffect(() => {
    if (!playing) return;
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      if (visible.current && document.visibilityState !== "hidden") {
        setT((prev) => {
          const next = prev + dt * SPEED;
          if (next >= SHIFT_MINUTES) {
            setPlaying(false);
            return SHIFT_MINUTES;
          }
          return next;
        });
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing]);

  const shift = useMemo(() => simulateShift(faults), [faults]);
  const values = useMemo(() => valueLine(line), [line]);
  const loan = useMemo(() => credit(line, inputs), [line, inputs]);
  const cover = useMemo(() => insure(line), [line]);

  const statuses = shift.status[m]!;
  const flow = shift.flow[m]!;
  const parts = Math.floor(shift.parts[m]!);
  const madeUsd = parts * LINE_ASSUMPTIONS.unitMarginUsd;
  const spec = specOf(selected);
  const model = MODELS[spec.model];
  const rec = line.cells.find((c) => c.id === selected)!;
  const val = values.byId.get(selected)!;
  const ins = cover.cells.find((c) => c.id === selected)!;
  const selectedStatus = statuses[LINE.findIndex((c) => c.id === selected)]!;

  /** Apply a change to the line and write what it did to the three headline figures. */
  const change = (label: string, next: LineState) => {
    const before = headline(line, inputs);
    const after = headline(next, inputs);
    setLine(next);
    setLog((prev) => [
      { n: ++serial.current, at: m, label, d: { value: after.value - before.value, facility: after.facility - before.facility, premium: after.premium - before.premium } },
      ...prev,
    ].slice(0, 6));
  };

  const faultOn = (id: string, label: string) => {
    if (ended) return;
    const at = m + 1;
    setFaults((prev) => [...prev.filter((f) => !(f.id === id && Math.abs(f.t - at) < 5)), { t: at, id }]);
    setT((prev) => Math.max(prev, at));
    change(label, applyFault(line, id));
  };
  const fault = () => {
    setAuto(false);
    faultOn(selected, `Fault on ${spec.job.toLowerCase()}`);
  };

  const clear = () => {
    setLine(initialLine());
    setFaults([]);
    setInputs({ ...CREDIT_ASSUMPTIONS });
    setLog([]);
    setT(0);
    scripted.current = false;
  };
  const reset = () => {
    setAuto(false);
    setPlaying(false);
    clear();
  };

  // Plays by itself: starts when it comes into view, and after a held beat at
  // the end of the shift starts again from a clean line.
  useEffect(() => {
    if (reduced || !auto || !inView || playing) return;
    if (!ended) {
      setPlaying(true);
      return;
    }
    const id = window.setTimeout(() => {
      loops.current += 1;
      clear();
      setPlaying(true);
    }, HOLD_MS);
    return () => window.clearTimeout(id);
    // `clear` only resets state; it is safe to leave out of the dependencies.
  }, [reduced, auto, inView, playing, ended]);

  // The example loop's one scripted event.
  useEffect(() => {
    if (!auto || !playing || scripted.current || m < SCRIPT.minute || m > SCRIPT.minute + 8) return;
    scripted.current = true;
    const id = SCRIPT.cells[loops.current % SCRIPT.cells.length]!;
    setSelected(id);
    faultOn(id, `Example: fault on ${specOf(id).job.toLowerCase()}`);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [auto, playing, m]);

  // Tell the 3D line what the twin says is happening.
  useEffect(() => {
    stageRef.current?.setLine({
      playing: playing && !ended,
      rate: flow,
      shifts: line.shifts,
      cells: LINE.map((c, i) => ({ id: c.id, state: statuses[i]!, selected: c.id === selected })),
    });
  }, [stageOn, playing, ended, flow, line.shifts, statuses, selected]);

  const pick = useCallback((e: React.MouseEvent) => {
    const box = stageBox.current;
    const stage = stageRef.current;
    if (!box || !stage) return;
    const r = box.getBoundingClientRect();
    const id = stage.pickLine((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height);
    if (id) setSelected(id);
  }, []);

  const lineWord = m === 0 ? "Waiting to start" : ended ? "Shift complete" : m >= BREAK.start && m < BREAK.end ? "Planned stop" : flow === 0 ? "Line stopped by a fault" : flow < 1 ? `Running at ${pct(flow)} of full rate` : "Running at full rate";
  const summary = `${clock(m)} into the shift. ${lineWord}. ${parts.toLocaleString("en-US")} parts made. Line value ${short(values.total)}, facility supported ${short(loan.facility)}, indicative premium ${full(cover.premium)} a year. Selected: ${spec.job}, ${STATUS_WORD[selectedStatus]}, worth ${short(val.value)}.`;
  const untouched = m === 0 && log.length === 0 && faults.length === 0;

  return (
    <div ref={rootRef} className={`plate ${styles.root}`}>
      <header className={styles.head}>
        <div>
          <p className="eyebrow">Factory twin</p>
          <p className={styles.sub}>One production line, ten robots. Pick a robot, play a shift, then make something go wrong.</p>
        </div>
        <Status kind="simulated">Example line · simulated data</Status>
      </header>

      <dl className={styles.figures}>
        <div>
          <dt>Line value today</dt>
          <dd className="num">{short(values.total)}</dd>
          <dd className={styles.figureNote}>{short(values.replacement)} to replace new</dd>
        </div>
        <div>
          <dt>Facility the line supports</dt>
          <dd className="num">{short(loan.facility)}</dd>
          <dd className={styles.figureNote}>
            Limited by {loan.binding} · covered {loan.coverage.toFixed(2)}×
          </dd>
        </div>
        <div>
          <dt>Indicative insurance a year</dt>
          <dd className="num">{full(cover.premium)}</dd>
          <dd className={styles.figureNote}>{pct(cover.rate, 2)} of replacement value</dd>
        </div>
      </dl>

      <div className={styles.grid} data-stage={stageOn ? "" : undefined}>
        <figure className={styles.plan}>
          {/* The working line. Present whenever motion is allowed; shown once it has drawn. */}
          {!reduced ? (
            <div ref={stageBox} className={styles.stage} data-on={stageOn ? "" : undefined} onClick={pick}>
              <canvas ref={canvasRef} className={styles.stageCanvas} aria-hidden="true" />
              {/* Values as real text, hung on the stage's own projection. */}
              <div className={styles.labels} aria-hidden="true">
                {stageOn
                  ? anchors.map((a) => {
                      const i = LINE.findIndex((c) => c.id === a.id);
                      const st = statuses[i]!;
                      return (
                        <span
                          key={a.id}
                          className={styles.label}
                          data-status={st}
                          data-selected={a.id === selected ? "" : undefined}
                          style={{ left: `${(a.x * 100).toFixed(2)}%`, top: `${(a.y * 100).toFixed(2)}%` }}
                        >
                          <b>{String(i + 1).padStart(2, "0")}</b>
                          {st === "fault" ? "Fault" : short(values.byId.get(a.id)!.value)}
                        </span>
                      );
                    })
                  : null}
              </div>
            </div>
          ) : null}
          {stageOn ? (
            // With the 3D line up, the cells are chosen from this list (or by clicking a robot).
            <div className={styles.cells} role="group" aria-label="Robots on the line. Choose one to see its value.">
              {LINE.map((c, i) => {
                const st = statuses[i]!;
                const on = c.id === selected;
                return (
                  <button
                    key={c.id}
                    type="button"
                    className={styles.chip}
                    data-status={st}
                    aria-pressed={on}
                    aria-label={`${c.job}: ${MODELS[c.model].label}. ${STATUS_WORD[st]}. Value today ${short(values.byId.get(c.id)!.value)}.`}
                    onClick={() => setSelected(c.id)}
                  >
                    {String(i + 1).padStart(2, "0")}
                  </button>
                );
              })}
            </div>
          ) : (
            <>
          <svg viewBox={`0 0 ${PLAN.w} ${PLAN.h}`} role="group" aria-label="Plan of the example line. Choose a robot to see its value.">
            <path d={BELT} className={styles.beltEdge} />
            <path d={BELT} className={styles.belt} />
            {/* Work-pieces: dashes that advance with the parts actually made. */}
            <path d={BELT} className={styles.pieces} pathLength={600} strokeDashoffset={-(shift.parts[m]! % 24)} data-moving={flow > 0 ? "" : undefined} />
            <path d="M2 60l4 4l-4 4" className={styles.arrow} />
            <path d="M10 172l-4 4l4 4" className={styles.arrow} />

            {LINE.map((c, i) => {
              const at = PLACES.get(c.id)!;
              const st = statuses[i]!;
              const v = values.byId.get(c.id)!;
              const on = c.id === selected;
              return (
                <g
                  key={c.id}
                  transform={`translate(${at.x} ${at.y})`}
                  className={styles.cell}
                  data-status={st}
                  data-selected={on ? "" : undefined}
                  role="button"
                  tabIndex={0}
                  aria-pressed={on}
                  aria-label={`${c.job}: ${MODELS[c.model].label}. ${STATUS_WORD[st]}. Value today ${short(v.value)}.`}
                  onClick={() => setSelected(c.id)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      setSelected(c.id);
                    }
                  }}
                >
                  <rect width={PLAN.box.w} height={PLAN.box.h} className={styles.cellBox} />
                  <text x="4" y="8.5" className={styles.cellNo}>
                    {String(i + 1).padStart(2, "0")}
                  </text>
                  {st === "fault" ? (
                    <text x={PLAN.box.w - 4} y="9" textAnchor="end" className={styles.cellFault}>
                      Fault
                    </text>
                  ) : null}
                  <g transform={`translate(${PLAN.box.w / 2} 17)`} className={styles.glyph}>
                    <Glyph type={MODELS[c.model].type} />
                  </g>
                  <text x={PLAN.box.w / 2} y={PLAN.box.h - 3.5} textAnchor="middle" className={styles.cellValue}>
                    {short(v.value)}
                  </text>
                </g>
              );
            })}
          </svg>
            </>
          )}
          <figcaption className={styles.caption}>
            <span>
              {lineWord} · {parts.toLocaleString("en-US")} parts · {full(madeUsd)} margin
            </span>
            <span className="num">{clock(m)} of 8h</span>
          </figcaption>
        </figure>

        <section className={styles.robot} aria-label="The selected robot">
          <p className={styles.blockTitle}>
            Robot {String(LINE.findIndex((c) => c.id === selected) + 1).padStart(2, "0")} · {spec.job}
          </p>
          <p className={styles.robotModel}>{model.label}</p>
          <table className={styles.table}>
            <caption className="sr-only">How this robot&apos;s value today is derived</caption>
            <tbody>
              <tr>
                <th scope="row">Replacement cost</th>
                <td>installed, new</td>
                <td className="num">{full(val.replacementCost)}</td>
              </tr>
              <tr>
                <th scope="row">Depreciation</th>
                <td>
                  {rec.ageYears} of {model.usefulLifeYears} years · {rec.hoursRun.toLocaleString("en-US")} hours run
                </td>
                <td className="num">−{pct(val.usedShare)}</td>
              </tr>
              <tr>
                <th scope="row">Condition</th>
                <td>
                  {pct(rec.condition)} · {rec.correctiveEvents} unplanned repair{rec.correctiveEvents === 1 ? "" : "s"}
                </td>
                <td className="num">×{val.conditionFactor.toFixed(2)}</td>
              </tr>
              <tr>
                <th scope="row">Floor</th>
                <td>{val.atFloor ? "applies: the adjusted figure is lower" : "does not apply"}</td>
                <td className="num">{full(val.floor)}</td>
              </tr>
              <tr className={styles.total}>
                <th scope="row">Value today</th>
                <td />
                <td className="num">{full(val.value)}</td>
              </tr>
              <tr>
                <th scope="row">Carries</th>
                <td>{val.peers ? `shares its stage: ${pct(val.flowShare)} of the flow` : "alone in its stage: the whole flow"}</td>
                <td className="num">{full(val.usdPerHour)}/h</td>
              </tr>
              <tr>
                <th scope="row">Breakdowns</th>
                <td>expected a year, record ×{ins.factor.toFixed(2)}</td>
                <td className="num">{ins.frequency.toFixed(2)}</td>
              </tr>
            </tbody>
          </table>
        </section>
      </div>

      <div className={styles.views}>
        <section aria-label="Financing the line">
          <p className={styles.blockTitle}>Financing the line</p>
          <table className={styles.table}>
            <tbody>
              <tr>
                <th scope="row">Collateral limit</th>
                <td>
                  {pct(inputs.advanceRate)} of {short(loan.collateral)}
                </td>
                <td className="num">{short(loan.collateralCap)}</td>
              </tr>
              <tr>
                <th scope="row">Cash-flow limit</th>
                <td>
                  {short(loan.cashAvailable)} a year after overhead, covered {CREDIT_ASSUMPTIONS.dscrFloor}×
                </td>
                <td className="num">{short(loan.cashFlowCap)}</td>
              </tr>
              <tr className={styles.total}>
                <th scope="row">Facility supported</th>
                <td>the smaller limit</td>
                <td className="num">{short(loan.facility)}</td>
              </tr>
              <tr>
                <th scope="row">Monthly payment</th>
                <td>
                  over {inputs.tenorMonths} months at {inputs.ratePct}%
                </td>
                <td className="num">{full(loan.monthlyPayment)}</td>
              </tr>
            </tbody>
          </table>
          <div className={styles.inputs}>
            <label>
              <span>
                Advance rate <b className="num">{pct(inputs.advanceRate)}</b>
              </span>
              <input
                type="range"
                min={30}
                max={80}
                step={5}
                value={Math.round(inputs.advanceRate * 100)}
                onChange={(e) => setInputs((p) => ({ ...p, advanceRate: Number(e.target.value) / 100 }))}
              />
            </label>
            <label>
              <span>Tenor</span>
              <select value={inputs.tenorMonths} onChange={(e) => setInputs((p) => ({ ...p, tenorMonths: Number(e.target.value) }))}>
                {TENORS.map((n) => (
                  <option key={n} value={n}>
                    {n} months
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span>Rate, % a year</span>
              <input
                type="number"
                inputMode="decimal"
                min={0}
                max={30}
                step={0.5}
                value={inputs.ratePct}
                onChange={(e) => setInputs((p) => ({ ...p, ratePct: Math.max(0, Math.min(30, Number(e.target.value) || 0)) }))}
              />
            </label>
          </div>
          <p className={styles.hint}>Advance rate, tenor and rate are your assumptions, not terms on offer.</p>
        </section>

        <section aria-label="Insuring the line">
          <p className={styles.blockTitle}>Insuring the line</p>
          <table className={styles.table}>
            <tbody>
              <tr>
                <th scope="row">Machinery breakdown</th>
                <td>
                  {cover.expectedBreakdowns.toFixed(2)} expected a year across {LINE.length} robots
                </td>
                <td className="num">{full(cover.mbPremium)}</td>
              </tr>
              <tr>
                <th scope="row">Business interruption</th>
                <td>
                  after {INSURANCE_ASSUMPTIONS.waitingHours} hours&apos; wait, on {short(cover.biSumInsured)} of margin
                </td>
                <td className="num">{full(cover.biPremium)}</td>
              </tr>
              <tr className={styles.total}>
                <th scope="row">Indicative premium</th>
                <td>a year</td>
                <td className="num">{full(cover.premium)}</td>
              </tr>
              <tr>
                <th scope="row">Dearest to insure</th>
                <td>{specOf(cover.worst.id).job}</td>
                <td className="num">×{cover.worst.factor.toFixed(2)}</td>
              </tr>
            </tbody>
          </table>
          <p className={styles.hint}>
            Running {line.shifts === 2 ? "two shifts" : "one shift"} a day
            {line.yearsAdded ? `, aged ${line.yearsAdded} year${line.yearsAdded === 1 ? "" : "s"}` : ""}. A robot&apos;s own stops and repairs move its
            share of the premium.
          </p>
        </section>
      </div>

      <div className={styles.controls}>
        <div className={styles.transport}>
          {!reduced ? (
            <button
              type="button"
              className={`${styles.btn} ${styles.primary}`}
              onClick={() => {
                // Pausing takes the line out of the example loop; playing puts it back.
                setAuto(!playing);
                if (ended) clear();
                setPlaying((p) => !p);
              }}
            >
              {playing ? "Pause" : ended ? "Play again" : m > 0 ? "Resume" : "Play the shift"}
            </button>
          ) : null}
          <button type="button" className={styles.btn} onClick={() => (setAuto(false), setT(Math.max(0, m - 30)))} disabled={m === 0}>
            <span aria-hidden="true">−30 min</span>
            <span className="sr-only">Back 30 minutes</span>
          </button>
          <button type="button" className={styles.btn} onClick={() => (setAuto(false), setT(Math.min(SHIFT_MINUTES, m + 30)))} disabled={ended}>
            <span aria-hidden="true">+30 min</span>
            <span className="sr-only">Forward 30 minutes</span>
          </button>
        </div>

        <label className={styles.scrub}>
          <span className="sr-only">Minute of the shift</span>
          <input
            type="range"
            min={0}
            max={SHIFT_MINUTES}
            step={1}
            value={m}
            onChange={(e) => {
              setAuto(false);
              setPlaying(false);
              setT(Number(e.target.value));
            }}
            aria-valuetext={`${clock(m)}, ${lineWord.toLowerCase()}`}
          />
        </label>

        <fieldset className={styles.events}>
          <legend>Make something happen</legend>
          <button type="button" className={styles.btn} onClick={fault} disabled={ended || selectedStatus === "fault"}>
            Fault on the selected robot
          </button>
          <button
            type="button"
            className={styles.btn}
            aria-pressed={line.shifts === 2}
            onClick={() => (setAuto(false), change(line.shifts === 2 ? "Back to one shift" : "Second shift added", setShifts(line, line.shifts === 2 ? 1 : 2)))}
          >
            {line.shifts === 2 ? "Back to one shift" : "Run a second shift"}
          </button>
          <button type="button" className={styles.btn} onClick={() => (setAuto(false), change("Line aged one year", ageOneYear(line)))} disabled={line.yearsAdded >= 6}>
            Age the line one year
          </button>
          <button type="button" className={styles.btn} onClick={reset} disabled={untouched}>
            Reset
          </button>
        </fieldset>
      </div>

      <div className={styles.logWrap}>
        <p className={styles.blockTitle}>What moved, and by how much</p>
        {log.length === 0 ? (
          <p className={styles.logEmpty}>Nothing yet. The example shift includes one fault; or cause one, add a shift or age the line.</p>
        ) : (
          <div className={styles.logScroll}>
            <table className={styles.log}>
              <thead>
                <tr>
                  <th scope="col">Change</th>
                  <th scope="col">Line value</th>
                  <th scope="col">Facility</th>
                  <th scope="col">Premium</th>
                </tr>
              </thead>
              <tbody>
                {log.map((l) => (
                  <tr key={l.n}>
                    <th scope="row">{l.label}</th>
                    <td className="num" data-sign={sign(l.d.value)}>
                      {delta(l.d.value)}
                    </td>
                    <td className="num" data-sign={sign(l.d.facility)}>
                      {delta(l.d.facility)}
                    </td>
                    <td className="num" data-sign={sign(l.d.premium)}>
                      {delta(l.d.premium)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Announced only when the cursor rests, never while playing. */}
      <p className="sr-only" aria-live="polite">
        {playing ? "" : summary}
      </p>

      <div className={styles.foot}>
        <p className={styles.note}>
          An example line with made-up robots and made-up dollars, to show the method. It is not a valuation, a quote or an
          offer, and nothing here controls a robot.
        </p>
        <Link className={`${styles.btn} ${styles.primary} ${styles.cta}`} href="/access/owners">
          Get your line financed
        </Link>
      </div>
    </div>
  );
}
