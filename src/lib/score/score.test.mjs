// Run: node --test src/lib/score/
import test from "node:test";
import assert from "node:assert/strict";
import {
  SCORE_METHOD, SCORE_MIN, SCORE_MAX, SHIFT_MINUTES, TASKS, scoreRecord, simulateShift, normaliseEvents,
} from "./score.ts";

const rec = (o = {}) => ({
  minutes: 480, tasksDue: 12, tasksDone: 12, runningMinutes: 480, outsideMinutes: 0,
  zoneMinutes: { floor: 480, aisle: 0, shared: 0, dock: 0 },
  incidents: { nearMiss: 0, collision: 0, fall: 0 }, ...o,
});

test("weights sum to 1", () => {
  const sum = SCORE_METHOD.components.reduce((a, c) => a + c.weight, 0);
  assert.ok(Math.abs(sum - 1) < 1e-9);
});

test("a perfect full record scores the maximum", () => {
  assert.equal(scoreRecord(rec()).score, SCORE_MAX);
});

test("the worst full record scores the minimum region and never below it", () => {
  const r = scoreRecord(rec({
    tasksDone: 0, runningMinutes: 0, outsideMinutes: 480,
    zoneMinutes: { floor: 0, aisle: 0, shared: 0, dock: 480 },
    incidents: { nearMiss: 0, collision: 0, fall: 1000 },
  }));
  assert.ok(r.score >= SCORE_MIN && r.score < SCORE_MIN + 5);
});

test("an empty record is a thin file at the midpoint", () => {
  const r = scoreRecord(rec({ minutes: 0, tasksDue: 0, tasksDone: 0, runningMinutes: 0, zoneMinutes: { floor: 0, aisle: 0, shared: 0, dock: 0 } }));
  assert.equal(r.score, Math.round((SCORE_MIN + SCORE_MAX) / 2));
  assert.equal(r.confidence, 0);
});

test("component points add up to the score", () => {
  const r = scoreRecord(rec({ tasksDone: 9, incidents: { nearMiss: 2, collision: 1, fall: 0 }, outsideMinutes: 12 }));
  const pts = r.components.reduce((a, c) => a + c.points, 0);
  assert.equal(Math.round(SCORE_MIN + pts), r.score);
});

test("each incident type lowers the score, fall most", () => {
  const base = scoreRecord(rec()).score;
  const nm = scoreRecord(rec({ incidents: { nearMiss: 1, collision: 0, fall: 0 } })).score;
  const co = scoreRecord(rec({ incidents: { nearMiss: 0, collision: 1, fall: 0 } })).score;
  const fa = scoreRecord(rec({ incidents: { nearMiss: 0, collision: 0, fall: 1 } })).score;
  assert.ok(base > nm && nm > co && co > fa);
});

test("the clean shift is deterministic, complete and finishes every task", () => {
  const a = simulateShift([]), b = simulateShift([]);
  assert.deepEqual(a.scores, b.scores);
  assert.equal(a.scores.length, SHIFT_MINUTES + 1);
  const end = a.records[SHIFT_MINUTES];
  assert.equal(end.tasksDue, TASKS.length);
  assert.equal(end.tasksDone, TASKS.length);
  assert.equal(end.runningMinutes, SHIFT_MINUTES);
  assert.ok(TASKS[TASKS.length - 1].end <= SHIFT_MINUTES);
  assert.ok(a.scores[SHIFT_MINUTES] > a.scores[0]);
});

test("a collision stops the robot, misses the task and lowers the final score", () => {
  const clean = simulateShift([]);
  const t = TASKS[3].start + 5;
  const hit = simulateShift([{ t, type: "collision" }]);
  assert.equal(hit.states[t], "stopped");
  assert.equal(hit.records[SHIFT_MINUTES].tasksDone, TASKS.length - 1);
  assert.equal(hit.records[SHIFT_MINUTES].runningMinutes, SHIFT_MINUTES - 10);
  assert.ok(hit.scores[SHIFT_MINUTES] < clean.scores[SHIFT_MINUTES]);
  assert.ok(hit.scores[t] < hit.scores[t - 1]);
  assert.ok(hit.log.some((l) => l.kind === "event" && l.t === t && l.delta < 0));
  assert.ok(hit.log.some((l) => l.kind === "taskMissed"));
});

test("leaving the area is recorded as outside, off the plan", () => {
  const t = 200;
  const s = simulateShift([{ t, type: "leave" }]);
  assert.equal(s.states[t + 3], "outside");
  assert.equal(s.zones[t + 3], null);
  assert.ok(s.positions[t + 5].x > 246);
  assert.equal(s.records[SHIFT_MINUTES].outsideMinutes, 12);
  assert.equal(s.states[t + 12], s.states[t + 12] === "outside" ? "never" : s.states[t + 12]);
});

test("an early fall counts in full: a thin file never damps bad evidence", () => {
  const s = simulateShift([{ t: 21, type: "fall" }]);
  assert.ok(s.scores[21] < s.scores[20] - 30);
  assert.ok(s.scores[31] < s.scores[0]);
});

test("events are sorted, clamped and one per minute", () => {
  const n = normaliseEvents([{ t: 900, type: "fall" }, { t: 5, type: "nearMiss" }, { t: 5, type: "fall" }, { t: -3, type: "leave" }]);
  assert.deepEqual(n.map((e) => e.t), [1, 5, SHIFT_MINUTES]);
});

test("scores always stay in range", () => {
  const ev = [];
  for (let t = 5; t < SHIFT_MINUTES; t += 17) ev.push({ t, type: ["fall", "collision", "leave", "nearMiss"][t % 4] });
  for (const s of simulateShift(ev).scores) assert.ok(s >= SCORE_MIN && s <= SCORE_MAX);
});
