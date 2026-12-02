/**
 * Ties the pieces of the live view together for one canvas: the scene, the
 * feed reader, the renderer, the frame loop and the polling. Framework-
 * agnostic; the React island only mounts it and renders what it reports.
 *
 * Sources of what is drawn:
 *   - the feed (polled): machines, this website's other requests in flight,
 *     and a token count per machine for everyone else's traffic;
 *   - the visitor's own request, pushed in from their own stream through
 *     `own`, at full fidelity;
 *   - or, only when the visitor asks for it while the live view is not
 *     connected, a simulated scenario that is flagged as such throughout.
 */
import { createFeedReader } from "./feed";
import { createFlow, type FinishedCall, type FlowPalette, type FlowStats, type RGB } from "./flow";
import { machineName, priceLabel, shortModel } from "./format";
import { applyEvents, applySnapshot, createScene, displayState } from "./reduce";
import { simulatedRequest, simulatedSnapshot } from "./simulated";
import { SELF, type FeedResponse, type NetEvent, type NetNode, type Snapshot } from "./types";

export type LiveMode = "connecting" | "live" | "offline" | "simulated";

export interface LiveState {
  mode: LiveMode;
  /** Whether the server has a model and key to answer questions with. */
  agent: boolean;
  stats: FlowStats;
  /** The machines, as text: for the list beside the picture. Capped; `stats.machines` is the full count. */
  machines: MachineLine[];
}

export interface MachineLine {
  id: string;
  name: string;
  state: string;
  model: string;
  price: string;
  speed: string;
}

export interface OwnRoute {
  nodeId: string | null;
  flightId: string | null;
  requestId: string | null;
  model: string;
  tokensInAbout?: number;
}

export interface OwnEnd {
  status: number;
  tokensOut: number;
  tokensIn?: number;
  durationMs: number;
  usd: number | null;
}

/** The visitor's own request, driven by their stream. */
export interface OwnRequest {
  route(r: OwnRoute): void;
  first(ms: number): void;
  tokens(count: number): void;
  end(e: OwnEnd): void;
}

export interface LiveController {
  beginOwn(): OwnRequest;
  /** Switch to the simulated scenario and play one request. Returns the answer's words and when to show each. */
  playSimulated(): { words: { t: number; text: string }[]; endAt: number };
  setReduced(reduced: boolean): void;
  destroy(): void;
}

export interface LiveOptions {
  canvas: HTMLCanvasElement;
  /** The panel element: colours are read from its custom properties, and polling stops while it is off screen. */
  host: HTMLElement;
  fetchFeed(): Promise<FeedResponse>;
  reduced: boolean;
  selfLabel: string;
  onState(state: LiveState): void;
  onCall(call: FinishedCall): void;
}

/** A machine that served a request but is not in the feed's list. Named for what is known: nothing more. */
const UNLISTED: NetNode = { id: "n_unlisted", kind: "compute", state: "serving", label: "A machine on the network", simulated: false };

/** Resolves CSS custom properties on `host` to RGB, whatever colour syntax they are written in. */
export function readPalette(host: HTMLElement): { palette: FlowPalette; font: string } {
  const probe = document.createElement("span");
  probe.style.display = "none";
  host.appendChild(probe);
  const c = document.createElement("canvas");
  c.width = c.height = 1;
  const g = c.getContext("2d", { willReadFrequently: true })!;
  const get = (name: string): RGB => {
    probe.style.color = `var(${name})`;
    g.clearRect(0, 0, 1, 1);
    g.fillStyle = getComputedStyle(probe).color;
    g.fillRect(0, 0, 1, 1);
    const d = g.getImageData(0, 0, 1, 1).data;
    return [d[0] ?? 0, d[1] ?? 0, d[2] ?? 0];
  };
  const palette: FlowPalette = {
    token: get("--flow-token"),
    core: get("--flow-core"),
    money: get("--flow-money"),
    other: get("--flow-other"),
    bad: get("--flow-bad"),
    ink: get("--flow-ink"),
    ground: get("--flow-ground"),
    rule: get("--flow-rule"),
  };
  const font = getComputedStyle(host).fontFamily || "sans-serif";
  probe.remove();
  return { palette, font };
}

export function createLiveController(o: LiveOptions): LiveController {
  const scene = createScene();
  const reader = createFeedReader();
  let { palette, font } = readPalette(o.host);
  const flow = createFlow({ canvas: o.canvas, scene, palette, font, reduced: o.reduced, selfLabel: o.selfLabel, onCall: o.onCall });

  let mode: LiveMode = "connecting";
  let agent = false;
  let reduced = o.reduced;
  let destroyed = false;
  let onScreen = true;
  let pending: NetEvent[] = [];
  let needUnlisted = false;
  let lastSnapshot: Snapshot | null = null;
  let ownSeq = 0;
  let simSeq = 0;
  let ownActive = 0;
  let focusSent = 0;
  let lastActivity = Date.now();

  const running = () => !destroyed && onScreen && document.visibilityState !== "hidden";

  // An empty stage still shows the entry point.
  applySnapshot(scene, { t: Date.now(), nodes: [{ id: SELF, kind: "consumer", state: "serving", simulated: false }], edges: [] });

  function setSnapshot(snap: Snapshot) {
    lastSnapshot = snap;
    applySnapshot(scene, needUnlisted && !snap.nodes.some((n) => n.id === UNLISTED.id) ? { ...snap, nodes: [...snap.nodes, UNLISTED] } : snap);
  }
  function apply(events: NetEvent[]) {
    if (!events.length) return;
    lastActivity = Date.now();
    flow.effects(applyEvents(scene, events));
  }
  function pump(): boolean {
    if (!pending.length) return false;
    const now = Date.now();
    let i = 0;
    while (i < pending.length && pending[i]!.t <= now) i++;
    if (!i) return false;
    apply(pending.splice(0, i));
    return true;
  }
  const queue = (events: NetEvent[]) => {
    pending.push(...events);
    pending.sort((a, b) => a.t - b.t);
  };

  // ---- state out ----
  let lastState = 0;
  function report(force = false) {
    const now = performance.now();
    if (!force && now - lastState < 240) return;
    lastState = now;
    const machines: MachineLine[] = [];
    for (const n of scene.nodes.values()) {
      if (n.kind !== "compute") continue;
      if (machines.length >= 24) break;
      machines.push({
        id: n.id,
        name: machineName(n.id, n.label),
        state: displayState(n, scene.t),
        model: shortModel(n.model),
        price: priceLabel(n.pricePerMTokOut, n.models?.find((m) => m.id === n.model)?.free),
        speed: n.capacity?.tokPerSec ? `${Math.round(n.capacity.tokPerSec)} tokens/s ${n.capacitySource ?? "declared"}` : "",
      });
    }
    o.onState({ mode, agent, stats: flow.stats(), machines });
  }
  /** The page's engraving quickens while tokens reach this website (GuillocheField listens). */
  function focus(rate: number) {
    const want = reduced ? 0 : rate > 0 ? Math.min(1, 0.35 + rate / 60) : ownActive > 0 ? 0.2 : 0;
    if (Math.abs(want - focusSent) < 0.05 && !(want === 0 && focusSent !== 0)) return;
    focusSent = want;
    window.dispatchEvent(new CustomEvent("munerate:focus", { detail: want }));
  }

  // ---- frames ----
  let raf = 0;
  let timer: ReturnType<typeof setInterval> | null = null;
  let frame = 0;
  let active = true;
  function tick() {
    const pumped = pump();
    frame++;
    // At rest, machines breathe at a third of the frame rate; anything in flight gets every frame.
    if (active || pumped || frame % 3 === 0) active = flow.draw(performance.now());
    const s = flow.stats();
    focus(s.rate);
    report();
  }
  function loop() {
    raf = 0;
    if (!running() || reduced) return;
    tick();
    raf = requestAnimationFrame(loop);
  }
  function start() {
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    if (timer) clearInterval(timer);
    timer = null;
    if (!running()) return;
    if (reduced) {
      // No animation: a still picture, redrawn a few times a second so counts and states stay current.
      tick();
      timer = setInterval(() => running() && tick(), 250);
    } else raf = requestAnimationFrame(loop);
  }

  // ---- the feed ----
  let polling = false;
  let failures = 0;
  let pollTimer: ReturnType<typeof setTimeout> | null = null;
  async function poll() {
    if (polling || !running()) return;
    polling = true;
    try {
      const feed = await o.fetchFeed();
      if (destroyed) return;
      failures = 0;
      agent = feed.agent;
      if (feed.connected) {
        if (mode !== "live") {
          // From nothing, or from the simulation, to the real network: start clean so nothing simulated lingers.
          if (mode === "simulated") {
            pending = [];
            flow.clear();
            scene.requests.clear();
            scene.totals.tokens = scene.totals.usd = scene.totals.requests = 0;
          }
          reader.reset();
          mode = "live";
        }
        const { snapshot, events } = reader.read(feed, Date.now());
        setSnapshot(snapshot);
        queue(events);
      } else if (mode !== "simulated") mode = "offline";
    } catch {
      if (++failures >= 2 && mode !== "simulated") mode = "offline";
    } finally {
      polling = false;
      report(true);
    }
  }
  function schedulePoll() {
    if (pollTimer) clearTimeout(pollTimer);
    if (destroyed) return;
    // Once a second while there is something to watch; slower when the page has been quiet, or not connected.
    const quiet = Date.now() - lastActivity > 60_000;
    const wait = mode === "live" ? (quiet ? 3000 : 1000) : 8000;
    pollTimer = setTimeout(() => {
      void poll().finally(schedulePoll);
    }, wait);
  }

  // ---- lifecycle ----
  const io = new IntersectionObserver((entries) => {
    onScreen = entries.some((e) => e.isIntersecting);
    if (onScreen) {
      void poll();
      start();
    } else focus(0);
  });
  io.observe(o.host);
  const onVisibility = () => {
    if (running()) {
      void poll();
      start();
    }
  };
  document.addEventListener("visibilitychange", onVisibility);
  const ro = new ResizeObserver(() => {
    flow.resize();
    if (reduced && running()) tick();
  });
  ro.observe(o.canvas);
  // The plate's colours differ between the two themes.
  const mo = new MutationObserver(() => {
    ({ palette, font } = readPalette(o.host));
    flow.setPalette(palette, font);
  });
  mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  // The brand face may arrive after the first frame.
  void document.fonts?.ready.then(() => {
    if (destroyed) return;
    ({ palette, font } = readPalette(o.host));
    flow.setPalette(palette, font);
  });

  void poll().finally(schedulePoll);
  start();

  return {
    beginOwn() {
      const id = `own-${++ownSeq}`;
      let started = false;
      let ended = false;
      let firstSent = false;
      let route: string[] = [];
      let held = 0; // tokens that arrived before the route was known
      const now = () => Date.now();
      ownActive++;
      return {
        route(r) {
          reader.skipFlight(r.flightId, r.requestId);
          if (ended) return;
          if (started) {
            // Confirmed on a different machine than first thought: move the request, do not start another.
            const req = scene.requests.get(id);
            if (r.nodeId && scene.nodes.has(r.nodeId) && r.nodeId !== route[0] && req) {
              for (const old of route) {
                const n = scene.nodes.get(old);
                if (n) n.active = Math.max(0, n.active - 1);
              }
              route = [r.nodeId];
              req.route = route;
              scene.nodes.get(r.nodeId)!.active++;
              flow.reroute(id, route);
            }
            return;
          }
          let nodeId = r.nodeId && scene.nodes.has(r.nodeId) ? r.nodeId : null;
          if (!nodeId) {
            needUnlisted = true;
            if (lastSnapshot) setSnapshot(lastSnapshot);
            else applySnapshot(scene, { t: now(), nodes: [{ id: SELF, kind: "consumer", state: "serving", simulated: false }, UNLISTED], edges: [] });
            nodeId = UNLISTED.id;
          }
          route = [nodeId];
          started = true;
          apply([{ t: now(), type: "request_start", requestId: id, consumerId: SELF, route, model: r.model, tokensIn: r.tokensInAbout }]);
        },
        first(ms) {
          if (!started || ended || firstSent) return;
          firstSent = true;
          apply([{ t: now(), type: "first_token", requestId: id, ms }]);
        },
        tokens(count) {
          if (ended) return;
          if (!started || !firstSent) {
            held += count;
            return;
          }
          const n = count + held;
          held = 0;
          apply([{ t: now(), type: "tokens", requestId: id, hop: route.length, count: n }]);
        },
        end(e) {
          if (ended) return;
          ended = true;
          ownActive = Math.max(0, ownActive - 1);
          if (!started) return; // it never reached a machine: there is nothing to draw
          const ok = e.status === 200;
          const usd = ok ? (e.usd ?? 0) : 0;
          const events: NetEvent[] = [
            { t: now(), type: "request_end", requestId: id, tokensOut: ok ? e.tokensOut : 0, usd, tokensIn: e.tokensIn, status: e.status, durationMs: e.durationMs },
          ];
          if (usd > 0) events.push({ t: now(), type: "payment", from: SELF, to: route[0]!, usd, reason: "inference" });
          apply(events);
        },
      };
    },
    playSimulated() {
      const now = Date.now();
      if (mode !== "simulated") {
        pending = [];
        flow.clear();
        scene.requests.clear();
        scene.totals.tokens = scene.totals.usd = scene.totals.requests = 0;
        applySnapshot(scene, simulatedSnapshot(now));
        mode = "simulated";
      }
      const sim = simulatedRequest(now + 80, simSeq++);
      queue(sim.events);
      report(true);
      if (reduced && running()) tick();
      return { words: sim.words, endAt: sim.endAt };
    },
    setReduced(r) {
      reduced = r;
      flow.setReduced(r);
      if (r) focus(0);
      start();
    },
    destroy() {
      destroyed = true;
      if (raf) cancelAnimationFrame(raf);
      if (timer) clearInterval(timer);
      if (pollTimer) clearTimeout(pollTimer);
      io.disconnect();
      ro.disconnect();
      mo.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
      if (focusSent) window.dispatchEvent(new CustomEvent("munerate:focus", { detail: 0 }));
    },
  };
}
