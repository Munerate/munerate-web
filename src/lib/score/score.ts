/**
 * Robot credit score — the method, and a synthetic shift to play it on.
 *
 * Pure and deterministic: the same events always give the same score. No
 * imports, no clock, no randomness, so it runs in the browser, on the
 * server and under `node --test` unchanged.
 *
 * The score reads a robot's WORK RECORD: what it was asked to do, what it
 * finished, when it was running, where it worked, what went wrong, and
 * whether it stayed where it was permitted to be. Each of the five inputs
 * becomes a sub-score from 0 to 1; the weighted sum maps onto 300–850.
 *
 * A short record is a thin file: a sub-score above a neutral 0.5 is pulled
 * back toward it until enough of the shift has been observed, so a robot
 * cannot open at 850 on five clean minutes. Bad evidence is never damped.
 *
 * The shift below is SYNTHETIC. It demonstrates the method; it is not a
 * rating of any real robot.
 */

// ------------------------------------------------------------------ method

export const SCORE_MIN = 300;
export const SCORE_MAX = 850;
const SCORE_SPAN = SCORE_MAX - SCORE_MIN;

/** Minutes of record before the file stops being thin. */
export const THIN_FILE_MINUTES = 120;
const NEUTRAL = 0.5;

export type ComponentId = "work" | "incidents" | "uptime" | "area" | "zones";

export interface MethodComponent {
  id: ComponentId;
  name: string;
  weight: number;
  /** What is measured. */
  input: string;
  /** How the measurement becomes a 0–1 sub-score. */
  rule: string;
}

export type IncidentType = "nearMiss" | "collision" | "fall";

/** Severity points per incident. A fall weighs ten near misses. */
export const INCIDENT_POINTS: Record<IncidentType, number> = { nearMiss: 1, collision: 4, fall: 10 };
/** Incident points at which the incident sub-score has halved. */
export const INCIDENT_HALF_POINTS = 6;
/** Share of the record spent outside the permitted area at which that sub-score reaches zero. */
export const AREA_ZERO_SHARE = 0.1;

export type ZoneId = "floor" | "aisle" | "shared" | "dock";

export interface Zone {
  id: ZoneId;
  name: string;
  /** Risk weight: 1 is the calmest place the robot works. */
  weight: number;
  note: string;
}

export const ZONES: Record<ZoneId, Zone> = {
  floor: { id: "floor", name: "Open floor", weight: 1.0, note: "Clear space, nothing to hit." },
  aisle: { id: "aisle", name: "Aisle", weight: 1.3, note: "Narrow, with racking on both sides." },
  shared: { id: "shared", name: "Shared with people", weight: 1.8, note: "People walk here while the robot works." },
  dock: { id: "dock", name: "Loading dock", weight: 2.4, note: "Vehicles, edges and moving loads." },
};

const MAX_ZONE_WEIGHT = Math.max(...Object.values(ZONES).map((z) => z.weight));

export const SCORE_METHOD: {
  /** One paragraph: the whole method in plain words. */
  summary: string;
  /** The five inputs as the page prints them. Weights sum to 1. */
  inputs: { id: ComponentId; label: string; weight: number; description: string }[];
  range: [number, number];
  mapping: string;
  thinFile: string;
  components: readonly MethodComponent[];
  incidentPoints: Record<IncidentType, number>;
  zones: readonly Zone[];
} = {
  summary: "",
  inputs: [],
  range: [SCORE_MIN, SCORE_MAX],
  mapping: `Score = ${SCORE_MIN} + ${SCORE_SPAN} × (weighted sum of the five sub-scores, each from 0 to 1), rounded to a whole number.`,
  thinFile: `Until ${THIN_FILE_MINUTES} minutes of record exist, a sub-score above the neutral ${NEUTRAL} is pulled back toward it in proportion to how much record is missing. A thin file limits how high a sub-score can read, never how low: an incident counts in full at once.`,
  components: [
    {
      id: "work",
      name: "Work completed",
      weight: 0.3,
      input: "Tasks finished as a share of tasks that have fallen due.",
      rule: "Finished ÷ due.",
    },
    {
      id: "incidents",
      name: "Incidents",
      weight: 0.3,
      input: `Near misses, collisions and falls, as severity points (${INCIDENT_POINTS.nearMiss}, ${INCIDENT_POINTS.collision} and ${INCIDENT_POINTS.fall}).`,
      rule: `1 ÷ (1 + points ÷ ${INCIDENT_HALF_POINTS}). No incidents scores 1; ${INCIDENT_HALF_POINTS} points halves it.`,
    },
    {
      id: "uptime",
      name: "Uptime",
      weight: 0.15,
      input: "Minutes running as a share of minutes scheduled.",
      rule: "Running ÷ scheduled.",
    },
    {
      id: "area",
      name: "Stays in its permitted area",
      weight: 0.15,
      input: "Minutes spent outside the area the robot is permitted to work in.",
      rule: `1 − (share of the record outside ÷ ${AREA_ZERO_SHARE * 100}%), floored at 0.`,
    },
    {
      id: "zones",
      name: "Where it works",
      weight: 0.1,
      input: "Time in each zone, multiplied by that zone's risk weight.",
      rule: `1 − (average weight − 1) ÷ (${MAX_ZONE_WEIGHT} − 1). All time on open floor scores 1.`,
    },
  ],
  incidentPoints: INCIDENT_POINTS,
  zones: Object.values(ZONES),
};

SCORE_METHOD.summary =
  `The score reads a robot's work record and nothing else. Five inputs each become a sub-score from 0 to 1; ` +
  `their weighted sum maps onto ${SCORE_MIN}–${SCORE_MAX}. ${SCORE_METHOD.thinFile} ` +
  `The same record always gives the same score.`;
SCORE_METHOD.inputs = SCORE_METHOD.components.map((c) => ({
  id: c.id,
  label: c.name,
  weight: c.weight,
  description: `${c.input} ${c.rule}`,
}));

/** What has been observed so far. Everything the score reads, and nothing else. */
export interface WorkRecord {
  /** Minutes of record. */
  minutes: number;
  tasksDue: number;
  tasksDone: number;
  runningMinutes: number;
  outsideMinutes: number;
  /** Minutes in each zone while running inside the permitted area. */
  zoneMinutes: Record<ZoneId, number>;
  incidents: Record<IncidentType, number>;
}

export interface ScoredComponent extends MethodComponent {
  /** 0–1 from the record alone. */
  raw: number;
  /** 0–1 after the thin-file cap. This is what is weighted. */
  value: number;
  /** Points this input contributes above the 300 floor. */
  points: number;
  /** The most it could contribute. */
  maxPoints: number;
}

export interface ScoreResult {
  score: number;
  /** 0–1: how much of a full file exists. */
  confidence: number;
  components: ScoredComponent[];
}

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

export function incidentPoints(incidents: Record<IncidentType, number>): number {
  return (
    incidents.nearMiss * INCIDENT_POINTS.nearMiss +
    incidents.collision * INCIDENT_POINTS.collision +
    incidents.fall * INCIDENT_POINTS.fall
  );
}

function rawSubScore(id: ComponentId, r: WorkRecord): number {
  switch (id) {
    case "work":
      return r.tasksDue > 0 ? clamp01(r.tasksDone / r.tasksDue) : NEUTRAL;
    case "incidents":
      return 1 / (1 + incidentPoints(r.incidents) / INCIDENT_HALF_POINTS);
    case "uptime":
      return r.minutes > 0 ? clamp01(r.runningMinutes / r.minutes) : NEUTRAL;
    case "area":
      return r.minutes > 0 ? clamp01(1 - r.outsideMinutes / r.minutes / AREA_ZERO_SHARE) : NEUTRAL;
    case "zones": {
      let total = 0;
      let weighted = 0;
      for (const z of Object.values(ZONES)) {
        total += r.zoneMinutes[z.id];
        weighted += r.zoneMinutes[z.id] * z.weight;
      }
      if (total <= 0) return NEUTRAL;
      return clamp01(1 - (weighted / total - 1) / (MAX_ZONE_WEIGHT - 1));
    }
  }
}

/** The whole method: a work record in, a 300–850 score and its breakdown out. */
export function scoreRecord(record: WorkRecord): ScoreResult {
  const confidence = clamp01(record.minutes / THIN_FILE_MINUTES);
  let sum = 0;
  const components = SCORE_METHOD.components.map((c) => {
    const raw = rawSubScore(c.id, record);
    // A thin file caps how good a robot can look, never how bad: bad evidence counts at once.
    const value = Math.min(raw, NEUTRAL + (raw - NEUTRAL) * confidence);
    sum += c.weight * value;
    return { ...c, raw, value, points: SCORE_SPAN * c.weight * value, maxPoints: SCORE_SPAN * c.weight };
  });
  return { score: Math.round(SCORE_MIN + SCORE_SPAN * sum), confidence, components };
}

// ------------------------------------------------- the synthetic shift

export const SHIFT_MINUTES = 480;

export interface Point {
  x: number;
  y: number;
}

/** Floor plan, in a 320 × 220 drawing. The permitted area is everything but the yard. */
export const PLAN = {
  width: 320,
  height: 220,
  /** The permitted area: the building. */
  area: { x: 14, y: 14, w: 232, h: 192 },
  zones: [
    { id: "floor" as ZoneId, x: 14, y: 14, w: 232, h: 192 },
    { id: "aisle" as ZoneId, x: 30, y: 30, w: 96, h: 76 },
    { id: "shared" as ZoneId, x: 30, y: 124, w: 96, h: 66 },
    { id: "dock" as ZoneId, x: 150, y: 124, w: 96, h: 82 },
  ],
  /** Outside the permitted area. */
  yard: { x: 246, y: 14, w: 60, h: 192 },
  home: { x: 196, y: 58 } as Point,
};

export interface Task {
  id: number;
  name: string;
  zone: ZoneId;
  /** Where the work happens. */
  at: Point;
  /** Minute the robot starts working (it travels there beforehand). */
  start: number;
  /** Minute the task falls due. */
  end: number;
}

const TRAVEL = 8; // minutes of travel before each task, on open floor

function plan(): Task[] {
  const stops: Array<[string, ZoneId, number, number, number]> = [
    ["Restock aisle A", "aisle", 52, 50, 34],
    ["Restock aisle B", "aisle", 102, 86, 30],
    ["Carry to packing", "shared", 54, 150, 26],
    ["Unload pallet", "dock", 198, 170, 40],
    ["Floor inspection", "floor", 196, 40, 22],
    ["Restock aisle A", "aisle", 60, 82, 32],
    ["Carry to packing", "shared", 100, 166, 28],
    ["Load outbound", "dock", 216, 150, 38],
    ["Restock aisle B", "aisle", 96, 46, 30],
    ["Carry to packing", "shared", 70, 140, 26],
    ["Unload pallet", "dock", 180, 186, 36],
    ["Floor inspection", "floor", 140, 60, 20],
  ];
  const tasks: Task[] = [];
  let t = 0;
  stops.forEach(([name, zone, x, y, duration], i) => {
    const start = t + TRAVEL;
    const end = start + duration;
    tasks.push({ id: i, name, zone, at: { x, y }, start, end });
    t = end;
  });
  return tasks;
}

export const TASKS: readonly Task[] = plan();

export type ShiftEventType = IncidentType | "leave";

export interface ShiftEvent {
  /** Minute of the shift, 1…SHIFT_MINUTES. */
  t: number;
  type: ShiftEventType;
}

export const EVENT_INFO: Record<ShiftEventType, { name: string; stopMinutes: number; outsideMinutes: number; note: string }> = {
  nearMiss: { name: "Near miss", stopMinutes: 0, outsideMinutes: 0, note: "Something came too close. No contact, no stop." },
  collision: { name: "Collision", stopMinutes: 10, outsideMinutes: 0, note: "Contact. The robot stops for 10 minutes." },
  fall: { name: "Fall", stopMinutes: 30, outsideMinutes: 0, note: "The robot goes down and is out for 30 minutes." },
  leave: { name: "Leaves its area", stopMinutes: 0, outsideMinutes: 12, note: "12 minutes outside the permitted area." },
};

export type MinuteState = "working" | "travelling" | "stopped" | "outside" | "idle";

export interface LogEntry {
  t: number;
  kind: "event" | "taskDone" | "taskMissed";
  label: string;
  /** Score change over that minute. */
  delta: number;
}

export interface Shift {
  /** Index = minute, 0…SHIFT_MINUTES. */
  scores: number[];
  results: ScoreResult[];
  records: WorkRecord[];
  positions: Point[];
  states: MinuteState[];
  zones: Array<ZoneId | null>;
  /** Per task: null while not yet due, then whether it finished. */
  taskDone: Array<boolean | null>[];
  log: LogEntry[];
}

const emptyRecord = (): WorkRecord => ({
  minutes: 0,
  tasksDue: 0,
  tasksDone: 0,
  runningMinutes: 0,
  outsideMinutes: 0,
  zoneMinutes: { floor: 0, aisle: 0, shared: 0, dock: 0 },
  incidents: { nearMiss: 0, collision: 0, fall: 0 },
});

const lerp = (a: Point, b: Point, k: number): Point => ({ x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k });

/** Where the plan puts the robot at minute m, ignoring disruptions. */
function planned(m: number): { at: Point; state: MinuteState; zone: ZoneId | null; task: Task | null } {
  let from = PLAN.home;
  for (const task of TASKS) {
    const depart = task.start - TRAVEL;
    if (m <= depart) break;
    if (m <= task.start) {
      return { at: lerp(from, task.at, (m - depart) / TRAVEL), state: "travelling", zone: "floor", task: null };
    }
    if (m <= task.end) {
      // A small orbit so the robot visibly works rather than freezing on the spot.
      const k = ((m - task.start) / (task.end - task.start)) * Math.PI * 2;
      return { at: { x: task.at.x + Math.cos(k) * 5, y: task.at.y + Math.sin(k) * 3 }, state: "working", zone: task.zone, task };
    }
    from = task.at;
  }
  const last = TASKS[TASKS.length - 1];
  if (last && m > last.end) return { at: last.at, state: "idle", zone: "floor", task: null };
  return { at: from, state: "idle", zone: "floor", task: null };
}

/** Events sorted, clamped to the shift, at most one per minute. */
export function normaliseEvents(events: readonly ShiftEvent[]): ShiftEvent[] {
  const seen = new Set<number>();
  return [...events]
    .map((e) => ({ t: Math.max(1, Math.min(SHIFT_MINUTES, Math.round(e.t))), type: e.type }))
    .sort((a, b) => a.t - b.t)
    .filter((e) => (seen.has(e.t) ? false : (seen.add(e.t), true)));
}

/**
 * Play the whole shift with these disruptions and score every minute.
 * A task is finished only if no stop or excursion overlapped it.
 */
export function simulateShift(input: readonly ShiftEvent[]): Shift {
  const events = normaliseEvents(input);
  const stopped = new Array<boolean>(SHIFT_MINUTES + 1).fill(false);
  const outside = new Array<boolean>(SHIFT_MINUTES + 1).fill(false);
  const eventAt = new Map<number, ShiftEvent>();
  for (const e of events) {
    eventAt.set(e.t, e);
    const info = EVENT_INFO[e.type];
    for (let m = e.t; m < e.t + info.stopMinutes && m <= SHIFT_MINUTES; m++) stopped[m] = true;
    for (let m = e.t; m < e.t + info.outsideMinutes && m <= SHIFT_MINUTES; m++) outside[m] = true;
  }

  const shift: Shift = { scores: [], results: [], records: [], positions: [], states: [], zones: [], taskDone: [], log: [] };
  const record = emptyRecord();
  const disrupted = TASKS.map(() => false);
  const done: Array<boolean | null> = TASKS.map(() => null);
  let last = planned(0).at;
  let heldAt: Point | null = null;

  const push = (m: number, at: Point, state: MinuteState, zone: ZoneId | null) => {
    const result = scoreRecord(record);
    shift.scores[m] = result.score;
    shift.results[m] = result;
    shift.records[m] = { ...record, zoneMinutes: { ...record.zoneMinutes }, incidents: { ...record.incidents } };
    shift.positions[m] = at;
    shift.states[m] = state;
    shift.zones[m] = zone;
    shift.taskDone[m] = [...done];
  };
  push(0, last, "idle", "floor");

  for (let m = 1; m <= SHIFT_MINUTES; m++) {
    const p = planned(m);
    const e = eventAt.get(m);
    let at = p.at;
    let state = p.state;
    let zone = p.zone;

    if (e && e.type !== "leave") record.incidents[e.type] += 1;

    record.minutes += 1;
    if (outside[m]) {
      // Out through the east wall into the yard, and back.
      const span = EVENT_INFO.leave.outsideMinutes;
      let k = 0;
      for (let b = m; b >= 1 && outside[b]; b--) k++;
      const depth = Math.sin((Math.min(k, span) / span) * Math.PI);
      const edge = { x: PLAN.area.x + PLAN.area.w, y: Math.max(40, Math.min(180, (heldAt ?? last).y)) };
      at = { x: edge.x + 8 + depth * 34, y: edge.y };
      state = "outside";
      zone = null;
      record.outsideMinutes += 1;
      record.runningMinutes += 1;
    } else if (stopped[m]) {
      at = heldAt ?? last;
      state = "stopped";
      zone = shift.zones[m - 1] ?? p.zone;
    } else {
      heldAt = null;
      record.runningMinutes += 1;
      if (zone) record.zoneMinutes[zone] += 1;
    }
    if ((outside[m] || stopped[m]) && !heldAt) heldAt = last;
    if (!outside[m]) last = at;

    for (const task of TASKS) {
      if (m > task.start && m <= task.end && (stopped[m] || outside[m])) disrupted[task.id] = true;
    }

    const before = shift.scores[m - 1] ?? SCORE_MIN;
    const logged: LogEntry[] = [];
    if (e) logged.push({ t: m, kind: "event", label: EVENT_INFO[e.type].name, delta: 0 });
    for (const task of TASKS) {
      if (task.end !== m) continue;
      record.tasksDue += 1;
      const ok = !disrupted[task.id];
      if (ok) record.tasksDone += 1;
      done[task.id] = ok;
      logged.push({ t: m, kind: ok ? "taskDone" : "taskMissed", label: `${task.name} ${ok ? "finished" : "not finished"}`, delta: 0 });
    }

    push(m, at, state, zone);
    const delta = (shift.scores[m] ?? before) - before;
    for (const entry of logged) shift.log.push({ ...entry, delta });
  }
  return shift;
}

/** One line on why a sub-score reads as it does, in plain numbers. */
export function explain(id: ComponentId, r: WorkRecord): string {
  switch (id) {
    case "work":
      return r.tasksDue ? `${r.tasksDone} of ${r.tasksDue} tasks finished` : "No tasks due yet";
    case "incidents": {
      const i = r.incidents;
      const n = i.nearMiss + i.collision + i.fall;
      if (!n) return "No incidents";
      const parts: string[] = [];
      if (i.nearMiss) parts.push(`${i.nearMiss} near miss${i.nearMiss > 1 ? "es" : ""}`);
      if (i.collision) parts.push(`${i.collision} collision${i.collision > 1 ? "s" : ""}`);
      if (i.fall) parts.push(`${i.fall} fall${i.fall > 1 ? "s" : ""}`);
      return `${parts.join(", ")} · ${incidentPoints(i)} points`;
    }
    case "uptime":
      return r.minutes ? `Running ${Math.round((r.runningMinutes / r.minutes) * 100)}% of ${r.minutes} min` : "Not started";
    case "area":
      return r.outsideMinutes ? `${r.outsideMinutes} min outside its area` : "Never left its area";
    case "zones": {
      const total = Object.values(r.zoneMinutes).reduce((a, b) => a + b, 0);
      if (!total) return "Not started";
      const avg = Object.values(ZONES).reduce((a, z) => a + r.zoneMinutes[z.id] * z.weight, 0) / total;
      return `Average zone weight ${avg.toFixed(2)}`;
    }
  }
}
