"use client";

import { useEffect, useRef, useState } from "react";
import styles from "./MoneyFlow.module.css";

type NodeId = "capital" | "owner" | "trustee" | "machines" | "collection" | "customer" | "munerate";
type EdgeKind = "money" | "work" | "tie" | "signal";

interface Node {
  id: NodeId;
  label: string;
  note: string;
  x: number;
  y: number;
  w: number;
}

const H = 56;
const NODES: readonly Node[] = [
  { id: "capital", label: "Capital provider", note: "Lender or investor", x: 20, y: 24, w: 130 },
  { id: "owner", label: "Owner", note: "Owns the machines", x: 210, y: 24, w: 130 },
  { id: "trustee", label: "Trustee", note: "Third party", x: 20, y: 140, w: 130 },
  { id: "machines", label: "Machines", note: "Do the work", x: 210, y: 140, w: 130 },
  { id: "collection", label: "Collection account", note: "Where payment lands", x: 20, y: 256, w: 130 },
  { id: "customer", label: "Customer", note: "Pays for the work", x: 210, y: 256, w: 130 },
  { id: "munerate", label: "Munerate", note: "Verifies · places · instructs", x: 80, y: 388, w: 200 },
];

interface Edge {
  id: string;
  kind: EdgeKind;
  d: string;
  /** Arrowhead: tip and direction in degrees (0 = pointing right). Ties have none. */
  tip?: [number, number, number];
  label?: { text: string; line2?: string; x: number; y: number; anchor?: "start" | "middle" | "end"; rotate?: number };
}

const EDGES: readonly Edge[] = [
  { id: "placed", kind: "money", d: "M150 52H206", tip: [210, 52, 0], label: { text: "Capital", x: 180, y: 43, anchor: "middle" } },
  { id: "owns", kind: "tie", d: "M275 80V140", label: { text: "Owns", x: 282, y: 113 } },
  { id: "work", kind: "work", d: "M275 196V252", tip: [275, 256, 90], label: { text: "Work", x: 282, y: 229 } },
  { id: "pays", kind: "money", d: "M210 284H154", tip: [150, 284, 180], label: { text: "Payment", x: 180, y: 275, anchor: "middle" } },
  { id: "held", kind: "money", d: "M85 256V200", tip: [85, 196, -90], label: { text: "Held", x: 92, y: 229 } },
  { id: "out-capital", kind: "money", d: "M85 140V84", tip: [85, 80, -90], label: { text: "Paid out", x: 92, y: 108, line2: "in order" } },
  { id: "out-owner", kind: "money", d: "M150 150L212 84", tip: [215, 80.5, -46.8] },
  {
    id: "telemetry",
    kind: "signal",
    d: "M340 168H352V416H284",
    tip: [280, 416, 180],
    label: { text: "Telemetry", x: 352, y: 300, anchor: "middle", rotate: -90 },
  },
  {
    id: "instruction",
    kind: "signal",
    d: "M80 416H8V168H16",
    tip: [20, 168, 0],
    label: { text: "Instruction", x: 8, y: 300, anchor: "middle", rotate: -90 },
  },
];

interface Step {
  title: string;
  text: string;
  nodes: NodeId[];
  edges: string[];
}

export const MONEY_FLOW_STEPS: readonly Step[] = [
  {
    title: "Capital is placed",
    text: "Capital is placed with the owner, against the machines.",
    nodes: ["capital", "owner", "machines"],
    edges: ["placed", "owns"],
  },
  {
    title: "The machines work",
    text: "The machines do work for the customer.",
    nodes: ["machines", "customer"],
    edges: ["work"],
  },
  {
    title: "The customer pays",
    text: "The customer pays into the collection account.",
    nodes: ["customer", "collection"],
    edges: ["pays"],
  },
  {
    title: "The trustee pays out",
    text: "The trustee holds the money and pays it out in order, on Munerate's instruction.",
    nodes: ["collection", "trustee", "capital", "owner", "munerate"],
    edges: ["held", "out-capital", "out-owner", "instruction"],
  },
  {
    title: "Munerate stays outside",
    text: "Throughout, telemetry runs from the machines to Munerate. Munerate verifies, places and instructs. It never holds the money.",
    nodes: ["machines", "munerate", "trustee"],
    edges: ["telemetry", "instruction"],
  },
];

const ADVANCE_MS = 5000;

const DESCRIPTION =
  "Diagram. Six parties sit on the path of the money: capital provider, owner, machines, customer, collection account and trustee. Munerate is drawn below a dividing line, outside that path, joined to it only by telemetry coming in from the machines and an instruction going out to the trustee.";

/**
 * How the money flows. Munerate is drawn outside the path of the money
 * because it never holds it. No fees and no institutions are shown.
 *
 * Interactive form: five steps, walked with the buttons or the arrow keys.
 * It advances on its own only while motion is allowed, the diagram is on
 * screen and the visitor has not taken over. `compact` is a still diagram
 * with the steps as a text list.
 */
export function MoneyFlow({ compact = false }: { compact?: boolean }) {
  const [step, setStep] = useState(0);
  const [auto, setAuto] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const visible = useRef(false);

  useEffect(() => {
    if (compact) return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setAuto((prev) => (mq.matches ? false : prev));
    setAuto(!mq.matches);
    mq.addEventListener("change", update);
    const el = rootRef.current;
    const io = new IntersectionObserver(([e]) => {
      visible.current = !!e?.isIntersecting;
    }, { threshold: 0.4 });
    if (el) io.observe(el);
    return () => {
      mq.removeEventListener("change", update);
      io.disconnect();
    };
  }, [compact]);

  useEffect(() => {
    if (compact || !auto) return;
    const id = window.setInterval(() => {
      if (visible.current && document.visibilityState !== "hidden") setStep((s) => (s + 1) % MONEY_FLOW_STEPS.length);
    }, ADVANCE_MS);
    return () => window.clearInterval(id);
  }, [auto, compact]);

  const go = (next: number) => {
    setAuto(false);
    setStep((next + MONEY_FLOW_STEPS.length) % MONEY_FLOW_STEPS.length);
  };

  const active = compact ? null : MONEY_FLOW_STEPS[step]!;
  const nodeOn = (id: NodeId) => !active || active.nodes.includes(id);
  const edgeOn = (id: string) => !active || active.edges.includes(id);

  const diagram = (
    <svg className={styles.svg} viewBox="0 0 360 460" role="img" aria-label={DESCRIPTION}>
      <rect x="14" y="8" width="332" height="320" className={styles.path} />
      <text x="180" y="342" textAnchor="middle" className={styles.pathLabel}>
        The path of the money
      </text>
      <line x1="0" x2="360" y1="360" y2="360" className={styles.divide} />
      <text x="180" y="376" textAnchor="middle" className={styles.pathLabel}>
        Outside it
      </text>

      {EDGES.map((e) => (
        <g key={e.id} className={styles.edge} data-kind={e.kind} data-on={edgeOn(e.id) ? "" : undefined} data-flow={active && edgeOn(e.id) ? "" : undefined}>
          <path d={e.d} />
          {e.tip ? <path className={styles.tip} d="M0 0L-7 -3.5V3.5Z" transform={`translate(${e.tip[0]} ${e.tip[1]}) rotate(${e.tip[2]})`} /> : null}
          {e.label ? (
            <text
              x={e.label.x}
              y={e.label.y}
              textAnchor={e.label.anchor ?? "start"}
              transform={e.label.rotate ? `rotate(${e.label.rotate} ${e.label.x} ${e.label.y})` : undefined}
              dominantBaseline={e.label.rotate ? "middle" : undefined}
            >
              {e.label.text}
              {e.label.line2 ? (
                <tspan x={e.label.x} dy="10">
                  {e.label.line2}
                </tspan>
              ) : null}
            </text>
          ) : null}
        </g>
      ))}

      {NODES.map((n) => (
        <g key={n.id} className={styles.node} data-id={n.id} data-on={nodeOn(n.id) ? "" : undefined}>
          <rect x={n.x} y={n.y} width={n.w} height={H} className={styles.box} />
          <rect x={n.x + 3} y={n.y + 3} width={n.w - 6} height={H - 6} className={styles.boxInner} />
          <text x={n.x + n.w / 2} y={n.y + 25} textAnchor="middle" className={styles.name}>
            {n.label}
          </text>
          <text x={n.x + n.w / 2} y={n.y + 41} textAnchor="middle" className={styles.noteText}>
            {n.note}
          </text>
        </g>
      ))}
    </svg>
  );

  if (compact) {
    return (
      <div className={styles.compact}>
        {diagram}
        <ol className="sr-only">
          {MONEY_FLOW_STEPS.map((s) => (
            <li key={s.title}>{s.text}</li>
          ))}
        </ol>
      </div>
    );
  }

  return (
    <div
      ref={rootRef}
      className={styles.root}
      role="group"
      aria-label="How the money flows, step by step"
      onKeyDown={(e) => {
        if (e.key === "ArrowRight" || e.key === "ArrowDown") {
          e.preventDefault();
          go(step + 1);
        } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
          e.preventDefault();
          go(step - 1);
        }
      }}
    >
      <div className={styles.figure}>{diagram}</div>

      <div className={styles.side}>
        <ol className={styles.steps}>
          {MONEY_FLOW_STEPS.map((s, i) => (
            <li key={s.title}>
              <button type="button" className={styles.step} aria-current={i === step ? "step" : undefined} onClick={() => go(i)}>
                <span className={`${styles.n} num`}>{String(i + 1).padStart(2, "0")}</span>
                <span>
                  <span className={styles.stepTitle}>{s.title}</span>
                  <span className={styles.stepText}>{s.text}</span>
                </span>
              </button>
            </li>
          ))}
        </ol>

        <div className={styles.nav}>
          <button type="button" className="btn" onClick={() => go(step - 1)}>
            Previous
          </button>
          <button type="button" className="btn" onClick={() => go(step + 1)}>
            Next
          </button>
          <span className={`${styles.count} num`}>
            Step {step + 1} of {MONEY_FLOW_STEPS.length}
          </span>
        </div>

        {/* Speaks only once the visitor is driving; silent while it advances on its own. */}
        <p className="sr-only" aria-live="polite">
          {auto ? "" : `Step ${step + 1}. ${active!.text}`}
        </p>
      </div>
    </div>
  );
}
