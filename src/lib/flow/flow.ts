/**
 * The Flow view: this website on one side, the machines on the other, and
 * every request drawn as it runs. The prompt goes out as a comet, the machine
 * works until its first token, tokens stream back, and when the request ends
 * its cost travels to the machine that served it.
 *
 * Ported from PodTorrent's dashboard (network/flow.js) with its layout and
 * motion grammar kept, and three changes: the colours come from the brand
 * (passed in as a palette read from CSS custom properties, never literals);
 * the left side is one entry point, this website, rather than a viewer's
 * keys; and on a narrow stage the same picture is laid out top to bottom.
 *
 * It draws only what the reducer reports (scene.requests and the effects of
 * each batch of events), so live and simulated data look the same. What is a
 * measurement and what is not: a request's start, first token, token counts,
 * duration and cost are the data's; how long a particle takes to cross the
 * stage is fixed, and a particle may stand for several tokens when many move.
 *
 * Framework-agnostic, zero dependencies, canvas 2D. The readout and the list
 * of finished calls are the caller's to render (stats() and onCall).
 */
import { fmtCount, machineName, priceLabel, secs, shortModel, usdFine } from "./format";
import { displayState, type Effect, type Scene, type SceneNode } from "./reduce";
import { SELF } from "./types";

export type RGB = [number, number, number];

export interface FlowPalette {
  /** Prompt out and tokens back. */
  token: RGB;
  /** The bright core of a token, and a machine at work. */
  core: RGB;
  /** Cost travelling to a machine. Nothing else is this colour. */
  money: RGB;
  /** Other clients' traffic, and secondary text. */
  other: RGB;
  bad: RGB;
  ink: RGB;
  ground: RGB;
  rule: RGB;
}

export interface FinishedCall {
  id: string;
  /** ms since epoch, when it ended */
  t: number;
  machine: string;
  hops: number;
  model: string;
  tokensIn?: number;
  tokensInExact?: boolean;
  tokens: number;
  ttftMs?: number;
  ms: number;
  usd?: number;
  status?: number;
  ok: boolean;
  simulated: boolean;
}

export interface FlowStats {
  /** Tokens per second reaching this website, smoothed. */
  rate: number;
  flying: number;
  calls: number;
  tokens: number;
  usd: number;
  machines: number;
  online: number;
  /** Machines with other clients' work on them right now. */
  busyElsewhere: number;
  slots: number;
  slotsFree: number;
}

export interface FlowOptions {
  canvas: HTMLCanvasElement;
  scene: Scene;
  palette: FlowPalette;
  font: string;
  reduced: boolean;
  /** The name drawn under the entry point. */
  selfLabel: string;
  onCall(call: FinishedCall): void;
}

export interface FlowView {
  /** Feed the effects of a batch of events, as the reducer returned them. */
  effects(fx: Effect[]): void;
  /** Draw one frame. Returns true while something is travelling or in flight (idle breathing does not count). */
  draw(now: number): boolean;
  resize(): void;
  setReduced(reduced: boolean): void;
  setPalette(palette: FlowPalette, font: string): void;
  stats(): FlowStats;
  /** A request in flight turned out to be on another machine: move it there. */
  reroute(requestId: string, route: string[]): void;
  /** Forget everything in motion and every running total (source changed). */
  clear(): void;
}

const OUT_MS = 460; // the prompt's trip to the machine
const BACK_MS = 720; // a token's trip back
const HOP_MS = 280; // between two machines of a layer-split route
const PAY_MS = 950; // the cost's trip to the machine
const MAX_PARTICLES = 4200;
const TAU = Math.PI * 2;
const NARROW = 600; // below this the stage is laid out top to bottom

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const easeIO = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
const rgba = (c: RGB, a: number) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
const hash = (s: string) => {
  let x = 2166136261;
  for (let i = 0; i < s.length; i++) x = Math.imul(x ^ s.charCodeAt(i), 16777619);
  return (x >>> 0) / 4294967296;
};

interface Pos {
  x: number;
  y: number;
  r: number;
  tx: number;
  ty: number;
  tr: number;
  kind: "key" | "machine";
  engaged: boolean;
  /** Width its name may take; 0 for none. */
  label: number;
  /** How many lines of text fit under it. */
  lines: number;
}

type Path = [number, number, number, number, number, number, number, number];

interface Req {
  id: string;
  key: string | null;
  route: string[];
  model: string;
  born: number;
  phase: "out" | "think" | "stream" | "done";
  arrive: number;
  comet: boolean;
  firstAt?: number;
  endAt?: number;
  ttft?: number;
  tokens: number;
  tokensIn?: number;
  lane: number;
  status?: number;
}

interface Particle {
  p: Path;
  t0: number;
  dur: number;
  spr: HTMLCanvasElement;
  size: number;
  a: number;
  off: number;
  ease: boolean;
  trail: number;
  fade: number;
  hit?: () => void;
}

interface EmitOptions {
  dur: number;
  spr: HTMLCanvasElement;
  size: number;
  a?: number;
  gap?: number;
  delay?: number;
  jitter?: number;
  spread?: number;
  ease?: boolean;
  trail?: number;
  fade?: number;
  hit?: () => void;
}

interface Float {
  x: number;
  y: number;
  text: string;
  color: RGB;
  t0: number;
  life: number;
  rise: number;
  size: number;
  stack?: string;
  align: CanvasTextAlign;
}

interface MachineFx {
  metered: number;
  flash: number;
  gold: number;
  hot: number;
  mine: boolean;
  notch: number;
}

export function createFlow(o: FlowOptions): FlowView {
  const { canvas, scene } = o;
  const ctx = canvas.getContext("2d")!;
  let pal = o.palette;
  let font = o.font;
  let reduced = o.reduced;
  let W = 1;
  let H = 1;
  let dpr = 1;
  let vertical = false;

  // ---- sprites: a soft dot drawn additively is the whole look ----
  const sprites = new Map<string, HTMLCanvasElement>();
  function sprite(color: RGB, core = true): HTMLCanvasElement {
    const k = color.join(",") + (core ? "" : "~");
    let s = sprites.get(k);
    if (!s) {
      s = document.createElement("canvas");
      s.width = s.height = 64;
      const g = s.getContext("2d")!;
      const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
      if (core) {
        grad.addColorStop(0, rgba(pal.ink, 1));
        grad.addColorStop(0.16, rgba(color, 1));
        grad.addColorStop(0.45, rgba(color, 0.3));
      } else {
        grad.addColorStop(0, rgba(color, 0.55));
        grad.addColorStop(0.5, rgba(color, 0.16));
      }
      grad.addColorStop(1, rgba(color, 0));
      g.fillStyle = grad;
      g.fillRect(0, 0, 64, 64);
      sprites.set(k, s);
    }
    return s;
  }
  const dot = (spr: HTMLCanvasElement, x: number, y: number, size: number, alpha: number) => {
    if (alpha <= 0.003) return;
    ctx.globalAlpha = Math.min(1, alpha);
    ctx.drawImage(spr, x - size / 2, y - size / 2, size, size);
  };

  // ---- layout: the entry point on one side, machines in rows on the other ----
  const pos = new Map<string, Pos>();
  /** Machines that have served this website since the page opened. */
  const touched = new Set<string>();
  let layoutKey = "";
  let hidden = 0; // machines there was no room to draw
  let hiddenAt: [number, number] = [0, 0];

  function place(id: string, x: number, y: number, r: number, kind: Pos["kind"], engaged: boolean, label: number, lines: number) {
    const p = pos.get(id);
    if (p) Object.assign(p, { tx: x, ty: y, tr: r, kind, engaged, label, lines });
    else pos.set(id, { x, y, r: 0, tx: x, ty: y, tr: r, kind, engaged, label, lines });
  }

  function relayout() {
    const nodes = [...scene.nodes.values()];
    const machines = nodes.filter((n) => n.kind === "compute");
    const key = `${W}x${H}|${machines.map((m) => m.id + m.state[0])}|${scene.edges.size}|${[...touched]}`;
    if (key === layoutKey) return;
    layoutKey = key;
    vertical = W < NARROW;

    // Machines of one layer-split route sit side by side, in layer order.
    const next = new Map<string, string>();
    const prev = new Map<string, string>();
    for (const e of scene.edges.values()) {
      if (e.kind !== "pipeline") continue;
      next.set(e.from, e.to);
      prev.set(e.to, e.from);
    }
    const seen = new Set<string>();
    let groups: string[][] = [];
    for (const m of machines) {
      if (seen.has(m.id) || (prev.has(m.id) && scene.nodes.has(prev.get(m.id)!))) continue;
      const ids = [m.id];
      seen.add(m.id);
      for (;;) {
        const n = next.get(ids[ids.length - 1]!);
        if (!n || seen.has(n) || !scene.nodes.has(n)) break;
        ids.push(n);
        seen.add(n);
      }
      groups.push(ids);
    }
    for (const m of machines) if (!seen.has(m.id)) groups.push([m.id]);
    const engaged = (g: string[]) => g.some((id) => touched.has(id));
    const off = (g: string[]) => scene.nodes.get(g[0]!)?.state === "offline";
    groups.sort((a, b) => Number(engaged(b)) - Number(engaged(a)) || Number(off(a)) - Number(off(b)) || a[0]!.localeCompare(b[0]!));
    const sizeOf = (id: string) => 0.86 + Math.min(0.3, Math.sqrt(scene.nodes.get(id)?.capacity?.tokPerSec ?? 0) / 30);
    hidden = 0;

    if (vertical) {
      // Top to bottom: the entry point above, machines in rows below it.
      const kr = 20;
      place(SELF, Math.max(kr + 20, W / 2 - 52), 26 + kr, kr, "key", true, W - 40, 2);
      const flat = groups.flat();
      const x0 = 14;
      const x1 = W - 14;
      const y0 = 26 + kr * 2 + 96;
      const y1 = H - 14;
      const availW = x1 - x0;
      const availH = Math.max(60, y1 - y0);
      // The largest cell that fits them all; below 24 px the rest are counted, not drawn.
      let cell = clamp(availW / Math.max(1, Math.min(flat.length, 4)), 24, 104);
      let perRow = Math.max(1, Math.floor(availW / cell));
      let rows = Math.ceil(flat.length / perRow) || 1;
      while (rows * Math.min(cell * 1.2, 92) > availH && cell > 24) {
        cell = Math.max(24, cell - 4);
        perRow = Math.max(1, Math.floor(availW / cell));
        rows = Math.ceil(flat.length / perRow) || 1;
      }
      const rowH = clamp(availH / rows, 24, 96);
      const fitRows = Math.max(1, Math.floor(availH / rowH));
      const shown = flat.slice(0, fitRows * perRow - (flat.length > fitRows * perRow ? 1 : 0));
      hidden = flat.length - shown.length;
      const usedRows = Math.ceil((shown.length + (hidden ? 1 : 0)) / perRow) || 1;
      const top = y0 + (availH - usedRows * rowH) / 2;
      shown.forEach((id, i) => {
        const row = Math.floor(i / perRow);
        const inRow = Math.min(perRow, shown.length + (hidden ? 1 : 0) - row * perRow);
        const cw = availW / inRow;
        const col = i % perRow;
        const lines = rowH >= 88 ? 2 : rowH >= 58 ? 1 : 0;
        const r = clamp(Math.min(cw * 0.28, (rowH - lines * 13) * 0.36) * sizeOf(id), 4, 20);
        place(id, x0 + (col + 0.5) * cw, top + row * rowH + r + 10, r, "machine", touched.has(id), lines ? cw - 6 : 0, lines);
      });
      if (hidden) {
        const i = shown.length;
        const row = Math.floor(i / perRow);
        const inRow = Math.min(perRow, i + 1 - row * perRow);
        hiddenAt = [x0 + ((i % perRow) + 0.5) * (availW / inRow), top + row * rowH + rowH / 2];
      }
    } else {
      const top = 22;
      const avail = Math.max(120, H - top - 22);
      const kx = clamp(W * 0.15, 92, 190);
      const kr = clamp(avail * 0.085, 20, 32);
      place(SELF, kx, top + avail / 2 - 26, kr, "key", true, 220, 3);

      const longest = Math.max(1, ...groups.map((g) => g.length));
      const x1 = W - 40;
      const x0 = Math.max(kx + 200, W * (groups.length > 6 ? 0.46 : longest > 2 ? 0.52 : 0.6));
      let rowH = clamp(avail / Math.max(1, groups.length), 30, 132);
      let perCol = Math.max(1, Math.floor(avail / rowH));
      let cols = Math.ceil(groups.length / perCol) || 1;
      // Never thinner than a machine and its gap: the rest are counted, not drawn.
      const maxCols = Math.max(1, Math.floor((x1 - x0) / (34 * longest)));
      if (cols > maxCols) {
        rowH = 30;
        perCol = Math.max(1, Math.floor(avail / rowH));
        cols = Math.min(maxCols, Math.ceil(groups.length / perCol));
        const room = cols * perCol - 1;
        hidden = groups.slice(room).reduce((a, g) => a + g.length, 0);
        groups = groups.slice(0, room);
      }
      const colW = (x1 - x0) / cols;
      const dx = Math.min(colW / (longest + 0.25), rowH * 1.3, 120);
      for (let c = 0; c < cols; c++) {
        // The ones in use go in the middle of the column, the rest above and below.
        const col: string[][] = [];
        groups.slice(c * perCol, (c + 1) * perCol).forEach((g, i) => (i % 2 ? col.unshift(g) : col.push(g)));
        const slots = col.length + (hidden && c === cols - 1 ? 1 : 0);
        const h0 = top + (avail - slots * rowH) / 2;
        col.forEach((g, i) => {
          const eng = engaged(g);
          const lines = rowH >= 118 ? 3 : rowH >= 94 ? 2 : rowH >= 54 ? 1 : 0;
          // Room for the ring around a working machine above, and the lines of text below.
          const maxR = lines ? (rowH - 26 - lines * 14) / 2 : rowH * 0.3;
          const y = h0 + (i + 0.5) * rowH - (lines ? (lines * 14 + 8) / 2 : 0);
          g.forEach((id, j) => {
            const r = clamp(Math.min(maxR, Math.min(rowH * 0.26, dx * 0.33) * sizeOf(id)), 4, 28);
            const room = !lines ? 0 : g.length === 1 ? Math.max(dx, Math.min(colW, 180)) - 8 : dx >= 76 ? dx - 8 : 0;
            place(id, x0 + c * colW + dx * 0.5 + j * dx, y, r, "machine", eng, room, lines);
          });
        });
        if (hidden && c === cols - 1) hiddenAt = [x0 + c * colW + dx * 0.5, h0 + (col.length + 0.5) * rowH];
      }
    }
    const keep = new Set(nodes.map((n) => n.id));
    for (const id of [...pos.keys()]) if (!keep.has(id)) pos.delete(id);
  }

  // ---- what is moving ----
  const reqs = new Map<string, Req>();
  let particles: Particle[] = [];
  let floats: Float[] = [];
  let rings: { id: string; color: RGB; t0: number; grow: number }[] = [];
  const machineFx = new Map<string, MachineFx>();
  const keyFx = { pulse: 0, fail: 0, flying: 0 };
  const totals = { calls: 0, tokens: 0, usd: 0 };
  let recent: [number, number][] = []; // [time, tokens] reaching this website in the last seconds
  let rateShown = 0;
  let dirty = true;
  const mf = (id: string): MachineFx => {
    let s = machineFx.get(id);
    if (!s) machineFx.set(id, (s = { metered: 0, flash: 0, gold: 0, hot: 0, mine: false, notch: 0 }));
    return s;
  };

  // Paths. Out bows one way, back bows the other, the cost goes straight: the three never cross on one pair.
  function curve(a: Pos, b: Pos, bow: number, lane = 0): Path {
    const ddx = b.x - a.x;
    const ddy = b.y - a.y;
    const len = Math.hypot(ddx, ddy) || 1;
    const ux = ddx / len;
    const uy = ddy / len;
    const ax = a.x + ux * (a.r + 4);
    const ay = a.y + uy * (a.r + 4);
    const bx = b.x - ux * (b.r + 4);
    const by = b.y - uy * (b.r + 4);
    const d = Math.max(30, Math.hypot(bx - ax, by - ay));
    const lift = bow * (22 + Math.min(40, d * 0.05) + lane * 9);
    // The normal that points up on a left-to-right path.
    const nx = uy;
    const ny = -ux;
    return [ax, ay, ax + ux * d * 0.42 + nx * lift, ay + uy * d * 0.42 + ny * lift, bx - ux * d * 0.42 + nx * lift, by - uy * d * 0.42 + ny * lift, bx, by];
  }
  const outPath = (q: Req): Path | null => {
    const a = q.key ? pos.get(q.key) : null;
    const b = pos.get(q.route[0] ?? "");
    return a && b ? curve(a, b, 1, q.lane) : null;
  };
  const backPath = (q: Req): Path | null => {
    const a = q.key ? pos.get(q.key) : null;
    const b = pos.get(q.route[q.route.length - 1] ?? "");
    if (!a || !b) return null;
    const p = curve(a, b, -1, q.lane);
    return [p[6], p[7], p[4], p[5], p[2], p[3], p[0], p[1]]; // machine to this website
  };
  const line = (a: Pos, b: Pos): Path => {
    const p = curve(a, b, 0);
    return [p[0], p[1], p[0] + (p[6] - p[0]) / 3, p[1] + (p[7] - p[1]) / 3, p[0] + ((p[6] - p[0]) * 2) / 3, p[1] + ((p[7] - p[1]) * 2) / 3, p[6], p[7]];
  };
  const at = (p: Path, t: number): [number, number] => {
    const u = 1 - t;
    return [
      u * u * u * p[0] + 3 * u * u * t * p[2] + 3 * u * t * t * p[4] + t * t * t * p[6],
      u * u * u * p[1] + 3 * u * u * t * p[3] + 3 * u * t * t * p[5] + t * t * t * p[7],
    ];
  };
  const stroke = (p: Path) => {
    ctx.beginPath();
    ctx.moveTo(p[0], p[1]);
    ctx.bezierCurveTo(p[2], p[3], p[4], p[5], p[6], p[7]);
    ctx.stroke();
  };

  function emit(p: Path | null, n: number, e: EmitOptions) {
    if (!p) return;
    if (reduced) {
      // Nothing travels, but what would have landed still lands.
      e.hit?.();
      return;
    }
    if (particles.length > MAX_PARTICLES) n = Math.ceil(n / 4);
    const now = performance.now();
    for (let i = 0; i < n; i++) {
      particles.push({
        p,
        t0: now + (e.delay ?? 0) + i * (e.gap ?? 0) + Math.random() * (e.jitter ?? 0),
        dur: e.dur * (0.9 + Math.random() * 0.2),
        spr: e.spr,
        size: e.size * (0.85 + Math.random() * 0.3),
        a: e.a ?? 1,
        off: (Math.random() - 0.5) * (e.spread ?? 0),
        ease: !!e.ease,
        trail: e.trail ?? 1,
        fade: e.fade ?? 0,
        hit: i === 0 ? e.hit : undefined,
      });
    }
  }
  /** A short ray out of a machine, for traffic whose other end is not shown. */
  function stub(id: string, spr: HTMLCanvasElement, n: number, a: number) {
    const m = pos.get(id);
    if (!m) return;
    // Away from this website, so other clients' tokens never look like ours.
    const base = vertical ? Math.PI / 2 : 0;
    const ang = base + (Math.random() - 0.5) * 1.5;
    const len = Math.min(70, m.r * 3 + 24) + Math.random() * 30;
    const fx = m.x + Math.cos(ang) * (m.r + 4);
    const fy = m.y + Math.sin(ang) * (m.r + 4);
    const tx = m.x + Math.cos(ang) * (m.r + len);
    const ty = m.y + Math.sin(ang) * (m.r + len);
    emit([fx, fy, fx, fy, tx, ty, tx, ty], n, { dur: 620, spr, size: 9, a, gap: 40, spread: 4, fade: 1 });
  }
  function say(x: number, y: number, text: string, color: RGB, e: { life?: number; rise?: number; size?: number; stack?: string; align?: CanvasTextAlign } = {}) {
    // Two readouts at one place: the older moves up a line.
    if (e.stack) for (const f of floats) if (f.stack === e.stack) f.y -= 20;
    floats.push({ x, y, text, color, t0: performance.now(), life: e.life ?? 1500, rise: e.rise ?? 20, size: e.size ?? 11.5, stack: e.stack, align: e.align ?? "center" });
  }
  /** An expanding ring: something happened here. */
  const ring = (id: string, color: RGB, grow = 1.4) => {
    if (!reduced) rings.push({ id, color, t0: performance.now(), grow });
  };

  function launch(q: Req): boolean {
    const p = outPath(q);
    if (!p) return false;
    q.comet = true;
    const n = clamp(Math.round(3 + Math.log2(1 + (q.tokensIn ?? 30)) * 1.5), 4, 22);
    q.arrive = performance.now() + (reduced ? 0 : OUT_MS);
    emit(p, n, {
      dur: OUT_MS,
      spr: sprite(pal.token),
      size: 15,
      gap: 9,
      spread: 5,
      ease: true,
      trail: 4,
      hit: () => {
        for (const id of q.route) {
          const m = mf(id);
          m.flash = 1;
          m.mine = true;
        }
      },
    });
    keyFx.pulse = 1;
    ring(SELF, pal.token, 1.5);
    return true;
  }

  function effects(fx: Effect[]) {
    const now = performance.now();
    dirty = true;
    for (const f of fx) {
      if (f.kind === "start") {
        const r = scene.requests.get(f.requestId);
        if (!r || reqs.has(r.id)) continue;
        const key = r.consumerId ?? null;
        let lane = 0;
        if (key) {
          const used = new Set<number>();
          for (const x of reqs.values()) if (x.key === key && x.route[0] === r.route[0] && x.phase !== "done") used.add(x.lane);
          while (used.has(lane)) lane++;
        }
        const q: Req = { id: r.id, key, route: r.route, model: r.model, born: now, phase: "out", arrive: now + OUT_MS, comet: false, tokens: 0, tokensIn: r.tokensIn, lane };
        reqs.set(q.id, q);
        if (key) {
          keyFx.flying++;
          for (const id of r.route) touched.add(id);
          relayout();
          launch(q);
        } else {
          q.phase = "think";
          q.comet = true;
        }
      } else if (f.kind === "first") {
        const q = reqs.get(f.requestId);
        const r = scene.requests.get(f.requestId);
        if (!q || q.phase === "done") continue;
        q.phase = "stream";
        q.firstAt = now;
        q.ttft = r?.ttftMs;
        if (!q.key) continue;
        for (const id of q.route) {
          const x = mf(id);
          x.flash = 1;
          x.mine = true;
        }
        ring(q.route[q.route.length - 1]!, pal.token, 1.3);
        const m = pos.get(q.route[0]!);
        if (m) {
          if (vertical) say(m.x, m.y - m.r - 16, `first token ${secs(q.ttft)}`, pal.core, { life: 1700, rise: 12, stack: "f" + q.route[0] });
          else say(m.x - m.r - 14, m.y - m.r * 0.7, `first token ${secs(q.ttft)}`, pal.core, { life: 1700, rise: 14, align: "right", stack: "f" + q.route[0] });
        }
      } else if (f.kind === "end") {
        const q = reqs.get(f.requestId);
        const r = scene.requests.get(f.requestId);
        if (!q || q.phase === "done") continue;
        q.phase = "done";
        q.endAt = now;
        if (!q.key || !r) continue;
        const ok = (r.status ?? 200) === 200;
        const ms = r.durationMs ?? (r.t1 ?? r.t0) - r.t0;
        // A stream chunk can carry several tokens: settle the total on the network's final count.
        totals.tokens += Math.max(0, r.tokens - q.tokens);
        q.tokens = r.tokens;
        q.status = r.status;
        keyFx.flying = Math.max(0, keyFx.flying - 1);
        if (!ok) keyFx.fail = 1;
        totals.calls++;
        if (r.usd) totals.usd += r.usd;
        const k = pos.get(SELF);
        if (k) {
          const text = ok ? `✓ ${fmtCount(r.tokens)} tok · ${secs(ms)}${r.usd ? " · " + usdFine(r.usd) : ""}` : `✕ failed${r.status ? " (" + r.status + ")" : ""}`;
          if (vertical) say(k.x, k.y + k.r + 58, text, ok ? pal.ink : pal.bad, { life: 2800, rise: 10, size: 12, stack: "k" });
          else say(k.x + k.r + 14, k.y + 4, text, ok ? pal.ink : pal.bad, { life: 2800, rise: 26, size: 12.5, align: "left", stack: "k" });
        }
        ring(SELF, ok ? pal.ink : pal.bad, 1.2);
        const node = scene.nodes.get(q.route[0] ?? "");
        o.onCall({
          id: q.id,
          t: r.t1 ?? Date.now(),
          machine: node ? machineName(node.id, node.label) : "A machine on the network",
          hops: q.route.length,
          model: q.model,
          tokensIn: r.tokensIn,
          tokensInExact: r.tokensInExact,
          tokens: r.tokens,
          ttftMs: r.ttftMs,
          ms,
          usd: r.usd,
          status: r.status,
          ok,
          simulated: scene.simulated,
        });
      } else if (f.kind === "flow") flow(f, now);
    }
  }

  function flow(f: Extract<Effect, { kind: "flow" }>, now: number) {
    const q = f.requestId ? reqs.get(f.requestId) : null;
    if (f.unit === "tok") {
      if (q?.key) {
        if (f.to === q.key) {
          q.tokens += f.count;
          totals.tokens += f.count;
          recent.push([now, f.count]);
          const hot = mf(q.route[q.route.length - 1]!);
          hot.mine = true;
          hot.hot = 1;
          emit(backPath(q), Math.min(f.count, 14), {
            dur: BACK_MS,
            spr: sprite(pal.token),
            size: 10,
            jitter: 60,
            spread: 9,
            trail: 2,
            hit: () => {
              keyFx.pulse = Math.max(keyFx.pulse, 0.55);
            },
          });
        } else {
          const a = f.from ? pos.get(f.from) : null;
          const b = f.to ? pos.get(f.to) : null;
          if (a && b) emit(line(a, b), Math.min(f.count, 5), { dur: HOP_MS, spr: sprite(pal.token), size: 8, jitter: 50, spread: 5, trail: 1 });
          if (f.to) {
            const m = mf(f.to);
            m.mine = true;
            m.hot = 1;
          }
        }
      } else if (f.from) {
        // Someone else's traffic: the machine works, and its tokens leave towards a client that is not shown.
        const m = mf(f.from);
        m.mine = false;
        m.hot = Math.max(m.hot, 0.7);
        stub(f.from, sprite(pal.other), clamp(Math.round(Math.log2(1 + f.count)), 1, 6), 0.5);
      }
    } else if (f.to) {
      const id = f.to;
      const m = mf(id);
      const from = f.from ? pos.get(f.from) : null;
      const to = pos.get(id);
      const land = () => {
        m.metered += f.count;
        m.gold = 1;
        if (to) {
          ring(id, pal.money, 1.1);
          if (vertical) say(to.x, to.y - to.r - 14, `+${usdFine(f.count)}`, pal.money, { life: 1700, rise: 12, stack: "m" + id });
          else say(to.x + to.r + 12, to.y - to.r * 0.5, `+${usdFine(f.count)}`, pal.money, { life: 1700, rise: 16, align: "left", stack: "m" + id });
        }
      };
      if (from && to) {
        const n = clamp(Math.round(4 + 5 * Math.log10(1 + f.count / 1e-6)), 5, 30);
        emit(line(from, to), n, { dur: PAY_MS, spr: sprite(pal.money), size: 13, gap: 16, spread: 6, ease: true, trail: 3, hit: land });
      } else land();
    }
  }

  // ---- drawing ----
  function resize() {
    const r = canvas.getBoundingClientRect();
    W = Math.max(1, r.width);
    H = Math.max(1, r.height);
    dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    layoutKey = "";
    dirty = true;
  }

  interface TextOptions {
    bold?: boolean;
    align?: CanvasTextAlign;
    alpha?: number;
    plate?: boolean;
  }
  const text = (s: string, x: number, y: number, color: RGB, size = 12, t: TextOptions = {}) => {
    ctx.font = `${t.bold ? 700 : 500} ${size}px ${font}`;
    ctx.textAlign = t.align ?? "center";
    ctx.globalAlpha = t.alpha ?? 1;
    if (t.plate) {
      const w = ctx.measureText(s).width + 12;
      const px = t.align === "left" ? x - 6 : t.align === "right" ? x - w + 6 : x - w / 2;
      ctx.fillStyle = rgba(pal.ground, 0.84);
      ctx.fillRect(px, y - size * 0.5 - 4, w, size + 8);
    }
    ctx.fillStyle = rgba(color, 1);
    ctx.fillText(s, x, y);
  };
  /** Shortens a name to a width, with an ellipsis. */
  function fit(s: string, size: number, max: number): string {
    ctx.font = `500 ${size}px ${font}`;
    if (ctx.measureText(s).width <= max) return s;
    while (s.length > 3 && ctx.measureText(s + "…").width > max) s = s.slice(0, -1);
    return s + "…";
  }
  function hexagon(x: number, y: number, r: number, rot: number) {
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = rot + (i * TAU) / 6;
      if (i) ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
      else ctx.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
    }
    ctx.closePath();
  }
  const slotsOf = (n: SceneNode): [number, number] => {
    let slots = 0;
    let free = 0;
    for (const m of n.models ?? []) {
      slots += m.slots ?? 0;
      free += m.freeSlots ?? 0;
    }
    return [slots, Math.min(free, slots)];
  };

  let lastT = 0;
  function draw(now: number): boolean {
    relayout();
    const dt = Math.min(0.05, (now - lastT) / 1000 || 0.016);
    const still = reduced;
    const spin = still ? 0 : now / 1000;
    lastT = now;
    const k = still ? 1 : 1 - Math.exp(-dt * 7);
    let moving = false;
    for (const p of pos.values()) {
      if (Math.abs(p.tx - p.x) + Math.abs(p.ty - p.y) + Math.abs(p.tr - p.r) > 0.2) moving = true;
      p.x += (p.tx - p.x) * k;
      p.y += (p.ty - p.y) * k;
      p.r += (p.tr - p.r) * k;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";
    ctx.clearRect(0, 0, W, H);
    ctx.textBaseline = "middle";
    // The backdrop: a faint grid of dots, the plate's own ground showing through.
    ctx.fillStyle = rgba(pal.rule, 0.5);
    for (let x = 14; x < W; x += 28) for (let y = 14; y < H; y += 28) ctx.fillRect(x, y, 1, 1);

    // Requests whose prompt could not be drawn yet: send it now, or let it go.
    for (const q of reqs.values()) {
      if (q.key && !q.comet && q.phase !== "done" && !launch(q) && now - q.born > 4000) q.comet = true;
      if (q.phase === "out" && now >= q.arrive) q.phase = "think";
      if (q.phase === "done" && now - (q.endAt ?? 0) > 1400) reqs.delete(q.id);
    }

    ctx.globalCompositeOperation = "lighter";
    // Layer-split routes: the machines that share one model.
    ctx.lineWidth = 1;
    for (const e of scene.edges.values()) {
      const a = pos.get(e.to);
      const b = pos.get(e.from);
      if (e.kind !== "pipeline" || !a || !b) continue;
      ctx.strokeStyle = rgba(pal.other, 0.3);
      stroke(line(b, a));
    }
    // The lanes of requests in flight: out while the machine works, back while it streams.
    const labels: { x: number; y: number; s: string; c: RGB; born: number }[] = [];
    for (const q of reqs.values()) {
      if (!q.key) continue;
      const out = outPath(q);
      const back = backPath(q);
      if (!out || !back) continue;
      const gone = q.phase === "done" ? Math.max(0, 1 - (now - (q.endAt ?? now)) / 900) : 1;
      const bad = q.phase === "done" && (q.status ?? 200) !== 200;
      const c = bad ? pal.bad : pal.token;
      const beat = still ? 0.6 : 0.5 + 0.5 * Math.sin(now / 130 + q.lane);
      ctx.lineWidth = 1.6;
      ctx.strokeStyle = rgba(c, (q.phase === "stream" ? 0.2 : q.phase === "done" ? 0.3 : 0.25 + 0.3 * beat) * gone);
      if (q.phase === "out" || q.phase === "think") {
        ctx.setLineDash([3, 9]);
        ctx.lineDashOffset = -spin * 60;
      }
      stroke(out);
      ctx.setLineDash([]);
      if (q.phase === "stream" || q.phase === "done") {
        ctx.lineWidth = 2.2;
        ctx.strokeStyle = rgba(c, (0.26 + 0.16 * beat) * gone);
        stroke(back);
      }
      if (q.phase === "done") continue;
      const wait = now - q.born;
      const rate = q.firstAt && now - q.firstAt > 250 ? (q.tokens * 1000) / (now - q.firstAt) : 0;
      if (q.phase === "stream") {
        const [x, y] = at(back, 0.5);
        labels.push({ x, y: y + (vertical ? 0 : 15), s: `${fmtCount(q.tokens)} tok${rate ? ` · ${Math.round(rate)} tok/s` : ""}`, c: pal.core, born: q.born });
      } else {
        const [x, y] = at(out, 0.5);
        const model = vertical ? "" : `${shortModel(q.model)} · `;
        labels.push({ x, y: y - (vertical ? 0 : 15), s: `${q.tokensIn ? `~${fmtCount(q.tokensIn)} tok in · ` : ""}${model}${(wait / 1000).toFixed(1)} s`, c: pal.token, born: q.born });
      }
    }

    // Particles.
    let alive = 0;
    const lean = particles.length > 1600;
    for (const pt of particles) {
      const t = (now - pt.t0) / pt.dur;
      if (t >= 1) {
        pt.hit?.();
        continue;
      }
      particles[alive++] = pt;
      if (t < 0) continue;
      const u = pt.ease ? easeIO(t) : t;
      const fade = pt.fade > 0 ? 1 - t : Math.min(1, t * 9, (1 - t) * 7);
      const n = lean ? Math.min(1, pt.trail) : pt.trail;
      for (let i = 0; i <= n; i++) {
        const [x, y] = at(pt.p, Math.max(0, u - i * 0.022));
        const wob = pt.off * Math.sin(u * Math.PI);
        dot(pt.spr, x + (vertical ? wob : 0), y + (vertical ? 0 : wob), pt.size * (1 - i * 0.16), pt.a * fade * (i ? 0.5 / i : 1));
      }
    }
    particles.length = alive;

    // Rings.
    let ringsKept = 0;
    ctx.lineWidth = 1.6;
    for (const g of rings) {
      const t = (now - g.t0) / 700;
      const p = pos.get(g.id);
      if (t >= 1 || !p) continue;
      rings[ringsKept++] = g;
      ctx.globalAlpha = (1 - t) ** 2 * 0.9;
      ctx.strokeStyle = rgba(g.color, 1);
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r * (1.1 + g.grow * (1 - (1 - t) ** 3)), 0, TAU);
      ctx.stroke();
    }
    rings.length = ringsKept;
    ctx.globalAlpha = 1;

    // Machines.
    const flyingNow = [...reqs.values()].filter((q) => q.key && q.phase !== "done");
    for (const [id, p] of pos) {
      if (p.kind !== "machine" || p.r < 1) continue;
      const n = scene.nodes.get(id);
      if (!n) continue;
      const m = machineFx.get(id);
      const state = displayState(n, scene.t);
      const offline = state === "offline";
      const degraded = state === "degraded";
      const col = state === "computing" ? pal.core : offline || degraded ? pal.other : pal.token;
      const mine = flyingNow.filter((q) => q.route.includes(id));
      const working = mine.some((q) => q.phase === "think" || (q.phase === "out" && now >= q.arrive));
      const streaming = mine.some((q) => q.phase === "stream");
      const c = m?.mine || mine.length ? pal.token : pal.other;
      if (m) {
        m.flash = Math.max(0, m.flash - dt * 1.8);
        m.gold = Math.max(0, m.gold - dt * 1.3);
        m.hot = Math.max(0, m.hot - dt * 2.2);
        if (m.flash + m.gold + m.hot > 0.01) moving = true;
      }
      // At rest a machine breathes, each on its own slow beat: it is connected and waiting.
      const rest = offline ? 0 : still ? 0.5 : 0.5 + 0.5 * Math.sin(now / (1400 + hash(id) * 900) + hash(id) * TAU);
      ctx.globalCompositeOperation = "lighter";
      const glow = (m ? Math.max(m.flash, m.hot * 0.7) : 0) + (working ? 0.35 : 0) + (state === "computing" && !mine.length ? 0.18 : 0);
      if (glow > 0.01) dot(sprite(mine.length || m?.hot ? c : pal.core, false), p.x, p.y, p.r * (5 + (m?.flash ?? 0) * 3), glow);
      else if (!offline && p.r >= 6) dot(sprite(pal.token, false), p.x, p.y, p.r * 4.2, 0.1 + rest * 0.1);
      if (m?.gold) dot(sprite(pal.money, false), p.x, p.y, p.r * (4 + m.gold * 3), m.gold * 0.9);
      ctx.globalCompositeOperation = "source-over";
      ctx.globalAlpha = offline ? 0.4 : 1;
      ctx.fillStyle = rgba(pal.ground, 1);
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, TAU);
      ctx.fill();

      // The ring is the machine's slots: one segment each, lit while a request holds it.
      const [slots, free] = slotsOf(n);
      const lineW = p.engaged ? 1.8 : 1.3;
      ctx.lineWidth = lineW;
      if (degraded) ctx.setLineDash([2, 4]);
      if (slots > 1 && slots <= 12 && p.r >= 9 && !offline && !degraded) {
        const gap = Math.min(0.22, 1.6 / p.r);
        const seg = TAU / slots;
        for (let i = 0; i < slots; i++) {
          const busy = i < slots - free;
          ctx.strokeStyle = rgba(busy ? pal.core : pal.token, busy ? 1 : 0.5 + rest * 0.25);
          ctx.lineWidth = busy ? lineW + 0.8 : lineW;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r, -Math.PI / 2 + i * seg + gap / 2, -Math.PI / 2 + (i + 1) * seg - gap / 2);
          ctx.stroke();
        }
      } else {
        ctx.strokeStyle = rgba(col, offline ? 0.7 : state === "computing" ? 1 : 0.55 + rest * 0.3);
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, TAU);
        ctx.stroke();
      }
      ctx.setLineDash([]);
      if (p.r >= 9) {
        // a chip: a square with a lit core
        const s = p.r * 0.42;
        ctx.strokeStyle = rgba(col, 0.55);
        ctx.lineWidth = 1;
        ctx.strokeRect(p.x - s, p.y - s, s * 2, s * 2);
        ctx.fillStyle = mine.length ? rgba(pal.core, 1) : rgba(col, 0.75);
        ctx.beginPath();
        ctx.arc(p.x, p.y, Math.max(1.4, s * (0.34 + (streaming && !still ? 0.14 * Math.sin(now / 90) : 0))), 0, TAU);
        ctx.fill();
      }
      // The notch moves on each time the network confirms the machine is connected. If readings stop, so does it.
      if (!offline && p.r >= 6) {
        const fx = mf(id);
        const want = n.seen * 0.42;
        fx.notch += still ? want - fx.notch : (want - fx.notch) * Math.min(1, dt * 3);
        if (Math.abs(want - fx.notch) > 0.01) moving = true;
        const a = hash(id) * TAU + fx.notch;
        ctx.fillStyle = rgba(pal.ink, 0.85);
        ctx.beginPath();
        ctx.arc(p.x + Math.cos(a) * (p.r + 4), p.y + Math.sin(a) * (p.r + 4), 1.3, 0, TAU);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      if (working || streaming) {
        // working: two arcs chase each other; streaming: a full ring
        ctx.globalCompositeOperation = "lighter";
        ctx.strokeStyle = rgba(pal.core, 1);
        ctx.lineWidth = 2.2;
        ctx.lineCap = "round";
        if (streaming) {
          ctx.globalAlpha = still ? 0.8 : 0.55 + 0.35 * Math.sin(now / 110);
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r + 8, 0, TAU);
          ctx.stroke();
        } else if (still) {
          ctx.globalAlpha = 0.8;
          ctx.setLineDash([4, 5]);
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r + 8, 0, TAU);
          ctx.stroke();
          ctx.setLineDash([]);
        } else {
          for (let i = 0; i < 2; i++) {
            ctx.globalAlpha = 0.95;
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.r + 8, spin * 6 + i * Math.PI, spin * 6 + i * Math.PI + 1.25);
            ctx.stroke();
          }
        }
        ctx.lineCap = "butt";
        ctx.globalAlpha = 1;
        ctx.globalCompositeOperation = "source-over";
      }
      if (p.label && p.lines) {
        let y = p.y + p.r + 16;
        const dim = offline ? 0.5 : p.engaged ? 0.95 : 0.8;
        // Where names are tight the id alone is the name.
        const name = machineName(n.id, n.label);
        text(fit(p.label < 96 ? name.replace(/^Machine /, "") : name, 11, p.label), p.x, y, p.engaged ? pal.ink : pal.other, 11, { alpha: dim });
        // What this website's requests have run up on it — metered at its price, not paid out — takes the last line.
        const metered = m?.metered ? `metered ${usdFine(m.metered)}` : "";
        const extra: { s: string; money?: boolean }[] = [];
        const second = n.layers ? `layers ${n.layers[0]}–${n.layers[1]}` : offline ? "offline" : shortModel(n.model);
        if (second) extra.push({ s: second });
        const price = priceLabel(n.pricePerMTokOut, n.models?.find((x) => x.id === n.model)?.free);
        const speed = n.capacity?.tokPerSec ? `${Math.round(n.capacity.tokPerSec)} tok/s` : "";
        const third = offline ? "" : [price, speed].filter(Boolean).join(" · ");
        if (third) extra.push({ s: third });
        const room = p.lines - 1;
        const shownLines = extra.slice(0, room);
        if (metered && room > 0) shownLines[Math.min(shownLines.length, room - 1)] = { s: metered, money: true };
        for (const l of shownLines) {
          y += 14;
          if (l.money) text(l.s, p.x, y, pal.money, 10.5, { bold: true });
          else text(fit(l.s, 10, p.label), p.x, y, pal.other, 10, { alpha: 0.8 });
        }
      }
    }
    if (hidden) text(`+${fmtCount(hidden)} more`, Math.min(hiddenAt[0], W - 44), hiddenAt[1], pal.other, 11, { alpha: 0.9, plate: true });

    // This website: the one entry point.
    const kp = pos.get(SELF);
    if (kp && kp.r >= 1) {
      keyFx.pulse = Math.max(0, keyFx.pulse - dt * 2.4);
      keyFx.fail = Math.max(0, keyFx.fail - dt * 0.8);
      if (keyFx.pulse + keyFx.fail > 0.01) moving = true;
      const breathe = still ? 0.5 : 0.5 + 0.5 * Math.sin(now / 900);
      ctx.globalCompositeOperation = "lighter";
      dot(sprite(pal.token, false), kp.x, kp.y, kp.r * (5.2 + keyFx.pulse * 2.6 + breathe * 0.4), 0.45 + keyFx.pulse * 0.5 + (keyFx.flying ? 0.2 : 0));
      if (keyFx.fail) dot(sprite(pal.bad, false), kp.x, kp.y, kp.r * 6, keyFx.fail);
      ctx.globalCompositeOperation = "source-over";
      ctx.fillStyle = rgba(pal.ground, 1);
      hexagon(kp.x, kp.y, kp.r, Math.PI / 6);
      ctx.fill();
      ctx.strokeStyle = rgba(pal.token, 1);
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.strokeStyle = rgba(pal.token, 0.55);
      ctx.lineWidth = 1.2;
      hexagon(kp.x, kp.y, kp.r * 0.58, Math.PI / 6 + spin * (keyFx.flying ? 1.6 : 0.25));
      ctx.stroke();
      ctx.globalCompositeOperation = "lighter";
      dot(sprite(pal.token), kp.x, kp.y, kp.r * (0.9 + keyFx.pulse * 0.7), 1);
      ctx.globalCompositeOperation = "source-over";
      const second = keyFx.flying ? `${keyFx.flying} in flight` : totals.calls ? "" : "ask a question to send a request";
      if (vertical) {
        // Beside it, not under it: the lanes leave downwards.
        const x = kp.x + kp.r + 12;
        text(o.selfLabel, x, kp.y - (second ? 8 : 0), pal.ink, 13, { bold: true, align: "left" });
        if (second) text(fit(second, 10.5, W - x - 8), x, kp.y + 9, keyFx.flying ? pal.core : pal.other, 10.5, { align: "left" });
      } else {
        const y = kp.y + kp.r + 18;
        text(o.selfLabel, kp.x, y, pal.ink, 13, { bold: true });
        if (second) text(second, kp.x, y + 16, keyFx.flying ? pal.core : pal.other, 10.5);
        if (totals.calls)
          text(`${fmtCount(totals.calls)} call${totals.calls === 1 ? "" : "s"} · ${fmtCount(totals.tokens)} tok · ${usdFine(totals.usd)}`, kp.x, y + (second ? 32 : 16), pal.other, 10.5);
      }
    }

    // Readouts on the lanes (the newest few), then what just happened.
    labels.sort((a, b) => b.born - a.born);
    const placed: { x: number; y: number; w: number }[] = [];
    for (const l of labels.slice(0, vertical ? 3 : 8)) {
      ctx.font = `500 11px ${font}`;
      const w = ctx.measureText(l.s).width + 18;
      l.x = clamp(l.x, w / 2 + 4, W - w / 2 - 4);
      for (let i = 0; i < 6 && placed.some((p) => Math.abs(p.x - l.x) < (p.w + w) / 2 && Math.abs(p.y - l.y) < 22); i++) l.y += 23;
      placed.push({ x: l.x, y: l.y, w });
      text(l.s, l.x, l.y, l.c, 11, { plate: true, alpha: 0.95 });
    }
    let kept = 0;
    for (const f of floats) {
      const t = (now - f.t0) / f.life;
      if (t >= 1) continue;
      floats[kept++] = f;
      ctx.font = `700 ${f.size}px ${font}`;
      const w = ctx.measureText(f.text).width + 12;
      const x = f.align === "left" ? clamp(f.x, 8, W - w) : f.align === "right" ? clamp(f.x, w, W - 8) : clamp(f.x, w / 2 + 2, W - w / 2 - 2);
      text(f.text, x, f.y - (still ? 0 : f.rise * (1 - (1 - t) ** 2)), f.color, f.size, { bold: true, plate: true, alpha: Math.min(1, t * 10, (1 - t) * 2.5), align: f.align });
    }
    floats.length = kept;
    ctx.globalAlpha = 1;

    while (recent.length && now - recent[0]![0] > 1500) recent.shift();
    const rate = recent.reduce((a, r) => a + r[1], 0) / 1.5;
    rateShown += (rate - rateShown) * (still ? 1 : 0.12);
    if (rateShown < 0.05) rateShown = 0;

    const wasDirty = dirty;
    dirty = false;
    // Active: anything travelling or in flight. Machines breathing at rest is not; the caller draws that at a slower beat.
    return wasDirty || moving || particles.length > 0 || rings.length > 0 || floats.length > 0 || reqs.size > 0 || rateShown > 0;
  }

  function stats(): FlowStats {
    let machines = 0;
    let online = 0;
    let busyElsewhere = 0;
    let slots = 0;
    let slotsFree = 0;
    for (const n of scene.nodes.values()) {
      if (n.kind !== "compute") continue;
      machines++;
      if (n.state === "offline") continue;
      online++;
      if (n.active === 0 && displayState(n, scene.t) === "computing") busyElsewhere++;
      const [s, f] = slotsOf(n);
      slots += s;
      slotsFree += f;
    }
    let flying = 0;
    for (const q of reqs.values()) if (q.key && q.phase !== "done") flying++;
    return { rate: rateShown, flying, calls: totals.calls, tokens: totals.tokens, usd: totals.usd, machines, online, busyElsewhere, slots, slotsFree };
  }

  function clear() {
    reqs.clear();
    particles = [];
    floats = [];
    rings = [];
    machineFx.clear();
    touched.clear();
    pos.clear();
    recent = [];
    rateShown = 0;
    keyFx.pulse = keyFx.fail = keyFx.flying = 0;
    totals.calls = totals.tokens = totals.usd = 0;
    layoutKey = "";
    dirty = true;
  }

  resize();
  return {
    effects,
    draw,
    resize,
    stats,
    clear,
    reroute(requestId, route) {
      const q = reqs.get(requestId);
      if (!q || q.phase === "done") return;
      q.route = route;
      for (const id of route) touched.add(id);
      layoutKey = "";
      dirty = true;
    },
    setReduced(r) {
      reduced = r;
      if (r) {
        particles = [];
        rings = [];
      }
      dirty = true;
    },
    setPalette(p, f) {
      pal = p;
      font = f;
      sprites.clear();
      dirty = true;
    },
  };
}
