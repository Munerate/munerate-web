"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Status } from "@/components/site/Status";
import {
  EVENT_INFO,
  PLAN,
  SCORE_MAX,
  SCORE_MIN,
  SHIFT_MINUTES,
  TASKS,
  ZONES,
  explain,
  simulateShift,
  type ShiftEvent,
  type ShiftEventType,
} from "@/lib/score";
import styles from "./RobotScore.module.css";

/** Shift minutes per second of playback: the whole shift in 40 s. */
const SPEED = 12;
const EVENT_TYPES: ShiftEventType[] = ["nearMiss", "collision", "fall", "leave"];

const clock = (m: number) => {
  const h = Math.floor(m / 60);
  return `${h}h ${String(Math.round(m) % 60).padStart(2, "0")}m`;
};

const signed = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${Math.abs(n)}` : "±0");

/** A sine run along a rectangle's edge: the engraved border of the plan. */
function waveBorder(x: number, y: number, w: number, h: number, amp = 1.6, period = 9) {
  const pts: string[] = [];
  const edge = (len: number, fn: (d: number, o: number) => [number, number]) => {
    for (let d = 0; d <= len; d += 1.5) {
      const [px, py] = fn(d, Math.sin((d / period) * Math.PI * 2) * amp);
      pts.push(`${px.toFixed(1)},${py.toFixed(1)}`);
    }
  };
  edge(w, (d, o) => [x + d, y + o]);
  edge(h, (d, o) => [x + w - o, y + d]);
  edge(w, (d, o) => [x + w - d, y + h - o]);
  edge(h, (d, o) => [x + o, y + h - d]);
  return `M${pts.join("L")}Z`;
}

/**
 * A playable robot credit score. The shift is synthetic and the scoring is
 * the pure function in src/lib/score: this component only plays a minute
 * cursor over a precomputed shift and lets the visitor add disruptions.
 *
 * Reduced motion: nothing auto-plays; the scrubber and step buttons reach
 * every state, and every change is also written out as text.
 */
export function RobotScore() {
  const [events, setEvents] = useState<ShiftEvent[]>([]);
  const [t, setT] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [reduced, setReduced] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const visible = useRef(true);

  const shift = useMemo(() => simulateShift(events), [events]);
  const m = Math.max(0, Math.min(SHIFT_MINUTES, Math.floor(t)));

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
    const io = new IntersectionObserver(([entry]) => {
      visible.current = !!entry?.isIntersecting;
    });
    io.observe(el);
    return () => io.disconnect();
  }, []);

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

  const result = shift.results[m]!;
  const record = shift.records[m]!;
  const score = shift.scores[m]!;
  const pos = shift.positions[m]!;
  const state = shift.states[m]!;
  const zone = shift.zones[m];
  const ended = m >= SHIFT_MINUTES;
  const shown = events.filter((e) => e.t <= m);
  const log = shift.log.filter((l) => l.t <= m).slice(-6).reverse();
  const tasksDone = shift.taskDone[m]!;
  const current = TASKS.find((task) => m > task.start - 8 && m <= task.end);

  const trail = useMemo(() => {
    const pts: string[] = [];
    for (let i = 0; i <= m; i++) {
      const p = shift.positions[i]!;
      pts.push(`${p.x.toFixed(1)},${p.y.toFixed(1)}`);
    }
    return pts.join(" ");
  }, [shift, m]);

  const spark = useMemo(() => {
    const W = 300;
    const H = 44;
    const y = (s: number) => H - 2 - ((s - SCORE_MIN) / (SCORE_MAX - SCORE_MIN)) * (H - 4);
    const pts: string[] = [];
    for (let i = 0; i <= m; i += 2) pts.push(`${((i / SHIFT_MINUTES) * W).toFixed(1)},${y(shift.scores[i]!).toFixed(1)}`);
    pts.push(`${((m / SHIFT_MINUTES) * W).toFixed(1)},${y(shift.scores[m]!).toFixed(1)}`);
    return { W, H, line: pts.join(" "), mid: y((SCORE_MIN + SCORE_MAX) / 2) };
  }, [shift, m]);

  const inject = (type: ShiftEventType) => {
    if (ended) return;
    const at = m + 1;
    setEvents((prev) => [...prev.filter((e) => e.t !== at), { t: at, type }]);
    // Step onto the event so its effect is on screen even when paused.
    setT((prev) => Math.max(prev, at));
  };

  const reset = () => {
    setPlaying(false);
    setEvents([]);
    setT(0);
  };

  const stateWord: Record<typeof state, string> = {
    working: current ? `Working: ${current.name}` : "Working",
    travelling: current ? `Travelling to: ${current.name}` : "Travelling",
    stopped: "Stopped after an incident",
    outside: "Outside its permitted area",
    idle: ended ? "Shift complete" : "Waiting to start",
  };

  const summary = `Minute ${m} of ${SHIFT_MINUTES}. Score ${score}. ${stateWord[state]}. ${record.tasksDone} of ${record.tasksDue} due tasks finished.`;

  return (
    <div ref={rootRef} className={`plate ${styles.root}`}>
      <header className={styles.head}>
        <div>
          <p className="eyebrow">Robot credit score</p>
          <p className={styles.sub}>One robot, one eight-hour shift. Play it, then make something go wrong.</p>
        </div>
        <Status kind="simulated">Simulated run</Status>
      </header>

      <div className={styles.grid}>
        <figure className={styles.floor}>
          <svg
            viewBox={`0 0 ${PLAN.width} ${PLAN.height}`}
            role="img"
            aria-label={`Floor plan of the simulated site. The robot is ${zone ? `in the zone “${ZONES[zone].name}”` : "outside its permitted area"}.`}
          >
            <defs>
              <pattern id="rs-hatch-aisle" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
                <line x1="0" y1="0" x2="0" y2="6" className={styles.hatch} />
              </pattern>
              <pattern id="rs-hatch-shared" width="4" height="4" patternUnits="userSpaceOnUse" patternTransform="rotate(-45)">
                <line x1="0" y1="0" x2="0" y2="4" className={styles.hatch} />
              </pattern>
              <pattern id="rs-hatch-dock" width="4" height="4" patternUnits="userSpaceOnUse">
                <line x1="0" y1="0" x2="0" y2="4" className={styles.hatch} />
                <line x1="0" y1="0" x2="4" y2="0" className={styles.hatch} />
              </pattern>
              <pattern id="rs-hatch-yard" width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(20)">
                <line x1="0" y1="0" x2="0" y2="9" className={styles.hatchFaint} />
              </pattern>
            </defs>

            <rect {...rect(PLAN.yard)} fill="url(#rs-hatch-yard)" />
            <text
              x={PLAN.yard.x + PLAN.yard.w / 2 + 6}
              y={PLAN.yard.y + PLAN.yard.h / 2}
              transform={`rotate(-90 ${PLAN.yard.x + PLAN.yard.w / 2 + 6} ${PLAN.yard.y + PLAN.yard.h / 2})`}
              className={styles.zoneLabel}
              textAnchor="middle"
            >
              Not permitted
            </text>

            <path d={waveBorder(PLAN.area.x, PLAN.area.y, PLAN.area.w, PLAN.area.h)} className={styles.border} />
            <rect {...rect(PLAN.area)} className={styles.borderInner} />

            {PLAN.zones.slice(1).map((z) => (
              <g key={z.id} data-active={zone === z.id ? "" : undefined} className={styles.zone}>
                <rect x={z.x} y={z.y} width={z.w} height={z.h} fill={`url(#rs-hatch-${z.id})`} />
                <rect x={z.x} y={z.y} width={z.w} height={z.h} className={styles.zoneEdge} />
                <text x={z.x + 5} y={z.y + 11} className={styles.zoneLabel}>
                  {ZONES[z.id].name} ×{ZONES[z.id].weight.toFixed(1)}
                </text>
              </g>
            ))}
            <text x={PLAN.area.x + 138} y={PLAN.area.y + 12} className={styles.zoneLabel}>
              {ZONES.floor.name} ×{ZONES.floor.weight.toFixed(1)}
            </text>

            {TASKS.map((task) => {
              const done = tasksDone[task.id];
              return (
                <g key={task.id} transform={`translate(${task.at.x} ${task.at.y})`}>
                  {done === true ? (
                    <circle r="3" className={styles.taskDone} />
                  ) : done === false ? (
                    <path d="M-3 -3L3 3M3 -3L-3 3" className={styles.taskMissed} />
                  ) : (
                    <circle r="3" className={styles.taskOpen} />
                  )}
                </g>
              );
            })}

            <polyline points={trail} className={styles.trail} />

            {shown.map((e) => {
              const p = shift.positions[e.t]!;
              return (
                <g key={e.t} transform={`translate(${p.x} ${p.y})`} className={styles.marker}>
                  {e.type === "nearMiss" ? (
                    <circle r="6" />
                  ) : e.type === "collision" ? (
                    <path d="M-6 -6L6 6M6 -6L-6 6" />
                  ) : e.type === "fall" ? (
                    <path d="M-6 -5H6L0 6Z" />
                  ) : (
                    <path d="M-6 0H6M2 -4L6 0L2 4" />
                  )}
                </g>
              );
            })}

            <g transform={`translate(${pos.x} ${pos.y})`} className={styles.robot} data-state={state}>
              <circle r="9" className={styles.robotRing} />
              <circle r="4.2" className={styles.robotCore} />
            </g>
          </svg>
          <figcaption className={styles.caption}>
            <span>{stateWord[state]}</span>
            <span className="num">{clock(m)} of 8h</span>
          </figcaption>
          <ul className={styles.key} aria-label="Zones and their risk weights">
            {Object.values(ZONES).map((z) => (
              <li key={z.id} data-active={zone === z.id ? "" : undefined}>
                <span>{z.name}</span>
                <span className="num">×{z.weight.toFixed(1)}</span>
              </li>
            ))}
          </ul>
        </figure>

        <div className={styles.panel}>
          <div className={styles.scoreRow}>
            <div>
              <p className={styles.scoreLabel}>Score</p>
              <p className={`${styles.score} num`}>{score}</p>
              <p className={styles.scoreRange}>
                {SCORE_MIN}–{SCORE_MAX}
                {result.confidence < 1 ? <> · thin file, {Math.round(result.confidence * 100)}% of a full record</> : null}
              </p>
            </div>
            <svg viewBox={`0 0 ${spark.W} ${spark.H}`} className={styles.spark} aria-hidden="true" preserveAspectRatio="none">
              <line x1="0" x2={spark.W} y1={spark.mid} y2={spark.mid} className={styles.sparkMid} />
              <polyline points={spark.line} className={styles.sparkLine} />
            </svg>
          </div>

          <table className={styles.breakdown}>
            <caption className="sr-only">What makes up the score at this minute</caption>
            <thead>
              <tr>
                <th scope="col">Input</th>
                <th scope="col">Reading</th>
                <th scope="col" className={styles.right}>
                  Points
                </th>
              </tr>
            </thead>
            <tbody>
              {result.components.map((c) => (
                <tr key={c.id}>
                  <th scope="row">
                    {c.name}
                    <span className={styles.bar} aria-hidden="true">
                      <span style={{ width: `${(c.value * 100).toFixed(1)}%` }} />
                    </span>
                  </th>
                  <td>{explain(c.id, record)}</td>
                  <td className={`${styles.right} num`}>
                    {Math.round(c.points)}
                    <span className={styles.of}> / {Math.round(c.maxPoints)}</span>
                  </td>
                </tr>
              ))}
              <tr className={styles.total}>
                <th scope="row">Floor</th>
                <td>Every score starts here</td>
                <td className={`${styles.right} num`}>{SCORE_MIN}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <div className={styles.controls}>
        <div className={styles.transport}>
          {!reduced ? (
            <button
              type="button"
              className={`${styles.btn} ${styles.primary}`}
              onClick={() => {
                if (ended) setT(0);
                setPlaying((p) => !p);
              }}
            >
              {playing ? "Pause" : ended ? "Play again" : m > 0 ? "Resume" : "Play the shift"}
            </button>
          ) : null}
          <button type="button" className={styles.btn} onClick={() => setT(Math.max(0, m - 10))} disabled={m === 0}>
            <span aria-hidden="true">−10 min</span>
            <span className="sr-only">Back 10 minutes</span>
          </button>
          <button type="button" className={styles.btn} onClick={() => setT(Math.min(SHIFT_MINUTES, m + 10))} disabled={ended}>
            <span aria-hidden="true">+10 min</span>
            <span className="sr-only">Forward 10 minutes</span>
          </button>
          <button
            type="button"
            className={styles.btn}
            onClick={() => {
              setPlaying(false);
              setT(SHIFT_MINUTES);
            }}
            disabled={ended}
          >
            Finish the shift
          </button>
          <button type="button" className={styles.btn} onClick={reset} disabled={m === 0 && events.length === 0}>
            Start over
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
              setPlaying(false);
              setT(Number(e.target.value));
            }}
            aria-valuetext={`${clock(m)}, score ${score}`}
          />
        </label>

        <fieldset className={styles.events}>
          <legend>Make something happen now</legend>
          {EVENT_TYPES.map((type) => (
            <button key={type} type="button" className={styles.btn} onClick={() => inject(type)} disabled={ended} title={EVENT_INFO[type].note}>
              {type === "leave" ? "Leave the area" : `Cause a ${EVENT_INFO[type].name.toLowerCase()}`}
            </button>
          ))}
        </fieldset>
      </div>

      <div className={styles.logWrap}>
        <p className={styles.logTitle}>What moved the score</p>
        {log.length === 0 ? (
          <p className={styles.logEmpty}>Nothing yet. Play the shift, or cause an incident.</p>
        ) : (
          <ol className={styles.log}>
            {log.map((l, i) => (
              <li key={`${l.t}-${l.kind}-${i}`} data-kind={l.kind}>
                <span className="num">{clock(l.t)}</span>
                <span>{l.label}</span>
                <span className="num" data-sign={l.delta > 0 ? "up" : l.delta < 0 ? "down" : "flat"}>
                  {signed(l.delta)}
                </span>
              </li>
            ))}
          </ol>
        )}
      </div>

      {/* Announced only when the cursor rests, never while playing. */}
      <p className="sr-only" aria-live="polite">
        {playing ? "" : summary}
      </p>

      <p className={styles.note}>
        A demonstration of the scoring method on a made-up shift. It is not a rating of any real robot, and the method is
        subject to change.
      </p>
    </div>
  );
}

const rect = (r: { x: number; y: number; w: number; h: number }) => ({ x: r.x, y: r.y, width: r.w, height: r.h });
