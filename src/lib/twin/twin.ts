/**
 * Factory twin: one example production line, with a dollar value on every
 * robot, the financing the line could support and an indicative insurance
 * view. Pure and deterministic; the component only reads the results.
 *
 * Everything here is an EXAMPLE. The line, its robots and every dollar are
 * made up to show the method; none of it is a valuation, a quote or an offer.
 * Robot types are generic: no maker, product or customer is represented.
 */

export type RobotType = "gantry" | "scara" | "station" | "sixaxis" | "cobot";
export type CellStatus = "working" | "idle" | "fault";

export interface RobotModel {
  type: RobotType;
  /** Generic description. Never a maker or product name. */
  label: string;
  /** Installed cost of the whole cell, new. */
  replacementCost: number;
  /** Mean running hours between breakdowns. */
  mtbfHours: number;
  usefulLifeYears: number;
}

/** Generic catalogue. Every figure is an assumption for the example. */
export const MODELS = {
  gantry: { type: "gantry", label: "Cartesian gantry, 3-axis tray handler", replacementCost: 165_000, mtbfHours: 40_000, usefulLifeYears: 10 },
  scara: { type: "scara", label: "SCARA arm, 400 mm reach", replacementCost: 120_000, mtbfHours: 60_000, usefulLifeYears: 8 },
  dispense: { type: "station", label: "Dispensing station, 3-axis", replacementCost: 150_000, mtbfHours: 25_000, usefulLifeYears: 8 },
  sixaxis: { type: "sixaxis", label: "Six-axis arm, 7 kg class", replacementCost: 260_000, mtbfHours: 50_000, usefulLifeYears: 10 },
  press: { type: "station", label: "Servo press-fit station", replacementCost: 210_000, mtbfHours: 30_000, usefulLifeYears: 10 },
  cobot: { type: "cobot", label: "Collaborative arm, 5 kg class", replacementCost: 140_000, mtbfHours: 35_000, usefulLifeYears: 8 },
} as const satisfies Record<string, RobotModel>;

export type ModelId = keyof typeof MODELS;

export interface CellSpec {
  id: string;
  /** Position in the line, 1-based; cells sharing a stage work in parallel. */
  stage: number;
  job: string;
  model: ModelId;
}

/** The example line: ten cells in eight stages, two of them doubled up. */
export const LINE: readonly CellSpec[] = [
  { id: "c1", stage: 1, job: "Tray loading", model: "gantry" },
  { id: "c2", stage: 2, job: "Placement A", model: "scara" },
  { id: "c3", stage: 2, job: "Placement B", model: "scara" },
  { id: "c4", stage: 3, job: "Dispensing", model: "dispense" },
  { id: "c5", stage: 4, job: "Assembly A", model: "sixaxis" },
  { id: "c6", stage: 4, job: "Assembly B", model: "sixaxis" },
  { id: "c7", stage: 5, job: "Press-fit", model: "press" },
  { id: "c8", stage: 6, job: "Fastening", model: "cobot" },
  { id: "c9", stage: 7, job: "Inspection", model: "cobot" },
  { id: "c10", stage: 8, job: "Pack-out", model: "gantry" },
];

export interface CellRecord {
  id: string;
  ageYears: number;
  /** Lifetime running hours. */
  hoursRun: number;
  /** 0..1, from the maintenance record: 1 is as new. */
  condition: number;
  /** Stops of an hour or more per 1,000 running hours. */
  stopsPer1000h: number;
  /** Corrective (unplanned) repairs on record. */
  correctiveEvents: number;
}

export interface LineState {
  cells: CellRecord[];
  /** Shifts worked per day. */
  shifts: 1 | 2;
  /** Whole years the line has been aged in this session. */
  yearsAdded: number;
}

export const LINE_ASSUMPTIONS = {
  /** Parts per running hour through the whole line. */
  flowPph: 150,
  /** Contribution margin per finished part. */
  unitMarginUsd: 1.2,
  shiftHours: 8,
  workingDaysYear: 250,
  /** Spare capacity of a cell that has a parallel peer: what it can absorb. */
  peerSpare: 0.15,
  /** Share of the line's margin that goes on overhead before debt service. */
  overheadShare: 0.45,
} as const;

export const VALUE_ASSUMPTIONS = {
  /** Running hours a year a cell is designed for (two shifts). */
  designHoursYear: 4_000,
  /** A working cell is never valued below this share of replacement cost. */
  floorShare: 0.15,
  /** Condition moves value between this share and 100% of the depreciated figure. */
  conditionFloor: 0.6,
} as const;

export const CREDIT_ASSUMPTIONS = {
  /** Lowest cover of debt service a lender is assumed to accept. */
  dscrFloor: 1.25,
  advanceRate: 0.5,
  ratePct: 9.5,
  tenorMonths: 60,
} as const;

export const INSURANCE_ASSUMPTIONS = {
  /** Average breakdown repair as a share of replacement cost. */
  repairShareOfReplacement: 0.12,
  /** Premium = expected loss / this. */
  targetLossRatio: 0.6,
  /** Hours of stoppage before business interruption cover responds. */
  waitingHours: 8,
  mbDeductible: 5_000,
  factorFloor: 0.7,
  factorCap: 3,
  /** Logged repair durations for the line, in hours: the tail a single robot cannot show. */
  repairHours: [3, 5, 9, 14, 6, 22, 4, 11],
} as const;

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
export const specOf = (id: string): CellSpec => LINE.find((c) => c.id === id) ?? LINE[0]!;
export const modelOf = (id: string): RobotModel => MODELS[specOf(id).model];

/** The line as first shown: a five-year-old line with mixed histories. */
export function initialLine(): LineState {
  const seed: Array<[string, number, number, number, number, number]> = [
    // id, age, hours, condition, stops/1000h, corrective repairs
    ["c1", 6, 11_800, 0.82, 2.1, 3],
    ["c2", 5, 10_200, 0.9, 1.2, 1],
    ["c3", 2, 4_100, 0.97, 0.8, 0],
    ["c4", 5, 10_400, 0.74, 3.4, 5],
    ["c5", 5, 10_300, 0.88, 1.6, 2],
    ["c6", 5, 9_900, 0.91, 1.3, 1],
    ["c7", 6, 12_100, 0.79, 2.6, 4],
    ["c8", 3, 6_200, 0.93, 1.5, 1],
    ["c9", 3, 6_000, 0.95, 1.0, 0],
    ["c10", 6, 11_900, 0.85, 1.9, 2],
  ];
  return {
    shifts: 1,
    yearsAdded: 0,
    cells: seed.map(([id, ageYears, hoursRun, condition, stopsPer1000h, correctiveEvents]) => ({ id, ageYears, hoursRun, condition, stopsPer1000h, correctiveEvents })),
  };
}

export const runningHoursYear = (state: LineState) => LINE_ASSUMPTIONS.shiftHours * LINE_ASSUMPTIONS.workingDaysYear * state.shifts;

// --------------------------------------------------------------- valuation

export interface CellValue {
  id: string;
  replacementCost: number;
  /** Share of life used by the calendar. */
  ageShare: number;
  /** Share of life used by running hours. */
  hoursShare: number;
  /** Mean of the two: what depreciation is taken on. */
  usedShare: number;
  afterDepreciation: number;
  conditionFactor: number;
  afterCondition: number;
  floor: number;
  /** Value today: the greater of the adjusted figure and the floor. */
  value: number;
  atFloor: boolean;
  /** Margin lost per running hour if this cell stops. */
  usdPerHour: number;
  /** Share of the line's flow that stops with it. */
  flowShare: number;
  peers: number;
}

export function valueCell(rec: CellRecord): CellValue {
  const model = modelOf(rec.id);
  const V = VALUE_ASSUMPTIONS;
  const ageShare = clamp(rec.ageYears / model.usefulLifeYears, 0, 1);
  const hoursShare = clamp(rec.hoursRun / (model.usefulLifeYears * V.designHoursYear), 0, 1);
  const usedShare = (ageShare + hoursShare) / 2;
  const afterDepreciation = model.replacementCost * (1 - usedShare);
  const conditionFactor = V.conditionFloor + (1 - V.conditionFloor) * clamp(rec.condition, 0, 1);
  const afterCondition = afterDepreciation * conditionFactor;
  const floor = model.replacementCost * V.floorShare;
  const value = Math.max(floor, afterCondition);

  // What the line loses per hour if this cell stops. A cell alone in its
  // stage stops the whole flow; one with a parallel peer loses only what the
  // peer cannot absorb with its spare capacity.
  const L = LINE_ASSUMPTIONS;
  const stage = specOf(rec.id).stage;
  const peers = LINE.filter((c) => c.stage === stage && c.id !== rec.id).length;
  const mine = L.flowPph / (peers + 1);
  const absorbed = peers * mine * L.peerSpare;
  const lostPph = Math.max(0, mine - absorbed);
  return {
    id: rec.id,
    replacementCost: model.replacementCost,
    ageShare,
    hoursShare,
    usedShare,
    afterDepreciation,
    conditionFactor,
    afterCondition,
    floor,
    value,
    atFloor: afterCondition <= floor,
    usdPerHour: lostPph * L.unitMarginUsd,
    flowShare: lostPph / L.flowPph,
    peers,
  };
}

export function valueLine(state: LineState) {
  const cells = state.cells.map(valueCell);
  return {
    cells,
    byId: new Map(cells.map((c) => [c.id, c])),
    total: cells.reduce((a, c) => a + c.value, 0),
    replacement: cells.reduce((a, c) => a + c.replacementCost, 0),
  };
}

// ---------------------------------------------------------------- financing

export interface CreditInputs {
  advanceRate: number;
  ratePct: number;
  tenorMonths: number;
}

export interface CreditResult {
  /** Value of the robots today: the collateral. */
  collateral: number;
  /** Advance rate × collateral. */
  collateralCap: number;
  /** Margin the line makes in a year at its current schedule. */
  marginYear: number;
  /** Margin left after overhead: what can service debt. */
  cashAvailable: number;
  /** Largest loan the cash can service at the cover floor. */
  cashFlowCap: number;
  /** The smaller of the two limits. */
  facility: number;
  binding: "collateral" | "cash flow";
  monthlyPayment: number;
  serviceYear: number;
  /** Cash available ÷ debt service at the facility; Infinity with no debt. */
  coverage: number;
}

/** Level monthly payment on a loan. */
export function payment(principal: number, ratePct: number, months: number): number {
  if (principal <= 0 || months <= 0) return 0;
  const r = ratePct / 100 / 12;
  return r === 0 ? principal / months : (principal * r) / (1 - Math.pow(1 + r, -months));
}

export function credit(state: LineState, inputs: CreditInputs = CREDIT_ASSUMPTIONS): CreditResult {
  const L = LINE_ASSUMPTIONS;
  const collateral = valueLine(state).total;
  const collateralCap = collateral * clamp(inputs.advanceRate, 0, 1);
  const marginYear = L.flowPph * L.unitMarginUsd * runningHoursYear(state);
  const cashAvailable = marginYear * (1 - L.overheadShare);
  const perDollar = payment(1, inputs.ratePct, inputs.tenorMonths) * 12;
  const cashFlowCap = perDollar > 0 ? cashAvailable / CREDIT_ASSUMPTIONS.dscrFloor / perDollar : 0;
  const facility = Math.max(0, Math.min(collateralCap, cashFlowCap));
  const monthlyPayment = payment(facility, inputs.ratePct, inputs.tenorMonths);
  const serviceYear = monthlyPayment * 12;
  return {
    collateral,
    collateralCap,
    marginYear,
    cashAvailable,
    cashFlowCap,
    facility,
    binding: collateralCap <= cashFlowCap ? "collateral" : "cash flow",
    monthlyPayment,
    serviceYear,
    coverage: serviceYear > 0 ? cashAvailable / serviceYear : Infinity,
  };
}

// ---------------------------------------------------------------- insurance

export interface CellInsurance {
  id: string;
  /** Record adjustment: this cell's stops and repairs against the line's. */
  factor: number;
  /** Expected breakdowns a year. */
  frequency: number;
  mbExpectedLoss: number;
  biExpectedLoss: number;
}

export interface InsuranceResult {
  replacementValue: number;
  /** Machinery breakdown: indicative annual premium. */
  mbPremium: number;
  /** Business interruption: indicative annual premium. */
  biPremium: number;
  premium: number;
  /** Premium as a share of replacement value. */
  rate: number;
  /** Gross margin a year: the sum a business interruption policy would insure. */
  biSumInsured: number;
  expectedBreakdowns: number;
  meanFactor: number;
  cells: CellInsurance[];
  worst: CellInsurance;
}

const median = (a: number[]) => {
  const s = [...a].sort((x, y) => x - y);
  return s.length ? s[Math.floor(s.length / 2)]! : 0;
};

export function insure(state: LineState): InsuranceResult {
  const A = INSURANCE_ASSUMPTIONS;
  const hours = runningHoursYear(state);
  const values = valueLine(state);
  // Each robot's record is read against the line as it was first surveyed,
  // so one robot's fault cannot make its neighbours look better.
  const reference = initialLine().cells;
  const medStops = median(reference.map((c) => c.stopsPer1000h)) || 1;
  const meanCorr = reference.reduce((a, c) => a + c.correctiveEvents, 0) / reference.length || 1;
  const excessHours = A.repairHours.reduce((a, h) => a + Math.max(0, h - A.waitingHours), 0) / A.repairHours.length;
  const cells = state.cells.map((c): CellInsurance => {
    const model = modelOf(c.id);
    const factor = clamp(0.5 * (c.stopsPer1000h / medStops) + 0.5 * (c.correctiveEvents / meanCorr), A.factorFloor, A.factorCap);
    const frequency = (hours / model.mtbfHours) * factor;
    const mbSeverity = Math.max(0, model.replacementCost * A.repairShareOfReplacement - A.mbDeductible);
    const biSeverity = excessHours * values.byId.get(c.id)!.usdPerHour;
    return { id: c.id, factor, frequency, mbExpectedLoss: frequency * mbSeverity, biExpectedLoss: frequency * biSeverity };
  });
  const mbPremium = cells.reduce((a, c) => a + c.mbExpectedLoss, 0) / A.targetLossRatio;
  const biPremium = cells.reduce((a, c) => a + c.biExpectedLoss, 0) / A.targetLossRatio;
  const L = LINE_ASSUMPTIONS;
  return {
    replacementValue: values.replacement,
    mbPremium,
    biPremium,
    premium: mbPremium + biPremium,
    rate: (mbPremium + biPremium) / values.replacement,
    biSumInsured: L.flowPph * L.unitMarginUsd * hours,
    expectedBreakdowns: cells.reduce((a, c) => a + c.frequency, 0),
    meanFactor: cells.reduce((a, c) => a + c.factor, 0) / cells.length,
    cells,
    worst: [...cells].sort((a, b) => b.mbExpectedLoss + b.biExpectedLoss - (a.mbExpectedLoss + a.biExpectedLoss))[0]!,
  };
}

// ------------------------------------------------------------------- events

/** A breakdown on one cell: it goes on the record and the robot is the worse for it. */
export function applyFault(state: LineState, id: string): LineState {
  return {
    ...state,
    cells: state.cells.map((c) =>
      c.id === id ? { ...c, condition: Math.max(0.2, c.condition - 0.12), stopsPer1000h: c.stopsPer1000h + 1.5, correctiveEvents: c.correctiveEvents + 1 } : c,
    ),
  };
}

export function setShifts(state: LineState, shifts: 1 | 2): LineState {
  return { ...state, shifts };
}

/** A year passes at the current schedule. */
export function ageOneYear(state: LineState): LineState {
  const hours = runningHoursYear(state);
  return {
    ...state,
    yearsAdded: state.yearsAdded + 1,
    cells: state.cells.map((c) => ({ ...c, ageYears: c.ageYears + 1, hoursRun: c.hoursRun + hours, condition: Math.max(0.2, c.condition - 0.03) })),
  };
}

export interface Headline {
  value: number;
  facility: number;
  premium: number;
}

export function headline(state: LineState, inputs: CreditInputs = CREDIT_ASSUMPTIONS): Headline {
  return { value: valueLine(state).total, facility: credit(state, inputs).facility, premium: insure(state).premium };
}

// ----------------------------------------------------------- the shift replay

export const SHIFT_MINUTES = 480;
/** Minutes a faulted cell stays down in the replay. */
export const FAULT_MINUTES = 75;
/** The planned mid-shift stop. */
export const BREAK = { start: 232, end: 250 } as const;

export interface ShiftFault {
  /** Minute the fault starts. */
  t: number;
  id: string;
}

export interface Shift {
  /** Status of each cell at each minute, in LINE order. */
  status: CellStatus[][];
  /** Share of full flow running at each minute, 0..1. */
  flow: number[];
  /** Finished parts by the end of each minute. */
  parts: number[];
}

/**
 * One shift, minute by minute. A fault on a cell alone in its stage stops
 * the line (the others wait); a fault on a doubled cell slows it to what the
 * peer can carry.
 */
export function simulateShift(faults: readonly ShiftFault[] = []): Shift {
  const L = LINE_ASSUMPTIONS;
  const status: CellStatus[][] = [];
  const flow: number[] = [];
  const parts: number[] = [];
  let made = 0;
  for (let m = 0; m <= SHIFT_MINUTES; m++) {
    const down = new Set(faults.filter((f) => m >= f.t && m < f.t + FAULT_MINUTES).map((f) => f.id));
    const onBreak = m >= BREAK.start && m < BREAK.end;
    let rate = m === 0 || onBreak ? 0 : 1;
    const stages = [...new Set(LINE.map((c) => c.stage))];
    for (const s of stages) {
      const cells = LINE.filter((c) => c.stage === s);
      const up = cells.filter((c) => !down.has(c.id)).length;
      if (up === 0) rate = 0;
      else if (up < cells.length) rate = Math.min(rate, (up / cells.length) * (1 + L.peerSpare));
    }
    status.push(LINE.map((c) => (down.has(c.id) ? "fault" : rate > 0 ? "working" : "idle")));
    flow.push(rate);
    made += (rate * L.flowPph) / 60;
    parts.push(made);
  }
  return { status, flow, parts };
}

// ------------------------------------------------------------------- method

export const TWIN_METHOD = {
  summary:
    "Each robot is valued from its replacement cost, its age, the hours it has run and its condition. The line's financing is the smaller of what the robots' value secures and what the line's margin can service. Insurance is priced from how often each robot is expected to break down and what a stoppage costs.",
  steps: [
    {
      id: "replacement",
      label: "Replacement cost",
      description: "What the cell would cost to install new, by generic robot type.",
    },
    {
      id: "depreciation",
      label: "Depreciation by age and hours",
      description:
        "The share of useful life used up is the mean of two measures: years in service over useful life, and hours run over the hours the cell is designed for. Replacement cost is reduced by that share.",
    },
    {
      id: "condition",
      label: "Condition",
      description: `The depreciated figure is scaled between ${Math.round(VALUE_ASSUMPTIONS.conditionFloor * 100)}% and 100% by the robot's condition, which falls with each unplanned repair.`,
    },
    {
      id: "floor",
      label: "Floor",
      description: `A working cell is never valued below ${Math.round(VALUE_ASSUMPTIONS.floorShare * 100)}% of its replacement cost.`,
    },
    {
      id: "earning",
      label: "Dollars per hour",
      description:
        "What the line loses per running hour if the robot stops. A robot alone in its stage stops the whole flow; one with a parallel peer loses only what the peer cannot absorb.",
    },
    {
      id: "collateral",
      label: "Collateral limit",
      description: "The advance rate applied to the value of the robots today.",
    },
    {
      id: "cashflow",
      label: "Cash-flow limit",
      description: `The largest loan whose payments the line's margin, after overhead, covers ${CREDIT_ASSUMPTIONS.dscrFloor} times. The facility is the smaller of the two limits.`,
    },
    {
      id: "breakdown",
      label: "Machinery breakdown",
      description:
        "Expected breakdowns a year are running hours over mean hours between failures, adjusted up or down by the robot's own record of stops and repairs against the rest of the line. Each costs a share of replacement cost, less a deductible.",
    },
    {
      id: "interruption",
      label: "Business interruption",
      description: `Each expected breakdown is costed at the hours a repair runs beyond a ${INSURANCE_ASSUMPTIONS.waitingHours}-hour waiting period, times the dollars per hour that robot carries. Premium is expected loss over a target loss ratio of ${Math.round(INSURANCE_ASSUMPTIONS.targetLossRatio * 100)}%.`,
    },
  ],
} as const;
