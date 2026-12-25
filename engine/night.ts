import {
  DEPTH_OF_DISCHARGE,
  IDLE_WATTS,
  INVERTER_EFFICIENCY,
  INVERTER_POWER_FACTOR,
  LIKELY_CHEMISTRY_WHEN_UNKNOWN,
  PEUKERT_EXPONENT,
  RATED_HOUR,
  ROOM_TEMPERATURE_FACTOR,
  valueFor,
} from "./assumptions";
import { applianceWatts, dutyCycle, runsAt, type Overrides } from "./load";
import type {
  Appliance,
  Chemistry,
  DayHours,
  HourRow,
  NightInput,
  NightOutcome,
  Outage,
  Scenario,
  ScenarioRun,
  StepState,
  SwitchOff,
  SystemQuote,
} from "./types";

export const STEP_MINUTES = 15;

/** The longest run of off hours on the 24-hour ring. Ties go to the one starting latest in the evening. */
export function findOutage(gridOff: DayHours): Outage | null {
  const off = Array.from({ length: 24 }, (_, h) => gridOff[h] === true);
  const count = off.filter(Boolean).length;
  if (count === 0) return null;
  if (count === 24) return { startMinute: 0, durationMinutes: 24 * 60 };

  let best: { start: number; length: number } | null = null;
  for (let start = 0; start < 24; start++) {
    const previous = (start + 23) % 24;
    if (!off[start] || off[previous]) continue;
    let length = 0;
    while (length < 24 && off[(start + length) % 24]) length++;
    const eveningRank = (start + 12) % 24;
    if (!best || length > best.length || (length === best.length && eveningRank > (best.start + 12) % 24)) {
      best = { start, length };
    }
  }
  if (!best) return null;
  return { startMinute: best.start * 60, durationMinutes: best.length * 60 };
}

/** Nominal battery energy from the quote, before health, depth of discharge or rate. */
export function nominalBatteryWh(system: SystemQuote): number | null {
  if (system.batteryKWh !== null) return system.batteryKWh * 1000;
  if (system.batteryVolts !== null && system.batteryAh !== null) {
    return (system.batteryCount ?? 1) * system.batteryVolts * system.batteryAh;
  }
  return null;
}

/**
 * The bank voltage, taking the batteries to be wired in series as most home inverter banks are.
 * Engineering judgement: a bank with strings in parallel has a lower voltage than this.
 */
export function bankVolts(system: SystemQuote): number | null {
  if (system.batteryVolts === null) return null;
  return (system.batteryCount ?? 1) * system.batteryVolts;
}

export function chemistryFor(system: SystemQuote, scenario: Scenario): Chemistry {
  if (system.batteryChemistry !== null) return system.batteryChemistry;
  if (scenario === "early") return "tubular_lead_acid";
  if (scenario === "late") return "lifepo4";
  return LIKELY_CHEMISTRY_WHEN_UNKNOWN;
}

export function steadyLimitWatts(system: SystemQuote, scenario: Scenario, overrides: Overrides = {}): number | null {
  if (system.inverterWatts !== null) return system.inverterWatts;
  if (system.inverterVA !== null) {
    return system.inverterVA * valueFor(INVERTER_POWER_FACTOR, scenario, overrides[INVERTER_POWER_FACTOR.id]);
  }
  return null;
}

/**
 * Capacity multiplier at a given draw, by Peukert's relation from the rated hour.
 * Capped at 1: below the rated rate the engine claims no extra capacity.
 */
export function rateFactor(nominalWh: number, ratedHour: number, exponent: number, dcWatts: number): number {
  if (dcWatts <= 0) return 1;
  const ratedWatts = nominalWh / ratedHour;
  return Math.min(1, Math.pow(ratedWatts / dcWatts, exponent - 1));
}

function isSwitchedOff(applianceId: string, minute: number, plan: readonly SwitchOff[]): boolean {
  return plan.some((s) => s.applianceId === applianceId && minute >= s.atMinute);
}

export interface StepLoad {
  averageWatts: number;
  peakWatts: number;
  running: string[];
}

export function loadAt(
  appliances: readonly Appliance[],
  localMinute: number,
  outageMinute: number,
  plan: readonly SwitchOff[],
  scenario: Scenario,
  overrides: Overrides,
): StepLoad {
  const hour = Math.floor(localMinute / 60);
  let averageWatts = 0;
  let peakWatts = 0;
  const running: string[] = [];
  for (const appliance of appliances) {
    if (!runsAt(appliance, hour) || isSwitchedOff(appliance.id, outageMinute, plan)) continue;
    const watts = applianceWatts(appliance, scenario, overrides) * appliance.quantity;
    averageWatts += watts * dutyCycle(appliance.type, scenario, overrides);
    peakWatts += watts;
    running.push(appliance.id);
  }
  return { averageWatts, peakWatts, running };
}

export function simulate(input: NightInput, outage: Outage, scenario: Scenario): ScenarioRun | null {
  const overrides = input.overrides ?? {};
  const nominalWh = nominalBatteryWh(input.system);
  if (nominalWh === null || nominalWh <= 0) return null;

  const chemistry = chemistryFor(input.system, scenario);
  const depth = valueFor(DEPTH_OF_DISCHARGE[chemistry], scenario, overrides[DEPTH_OF_DISCHARGE[chemistry].id]);
  const exponent = valueFor(PEUKERT_EXPONENT[chemistry], scenario, overrides[PEUKERT_EXPONENT[chemistry].id]);
  const temperature = valueFor(ROOM_TEMPERATURE_FACTOR, scenario, overrides[ROOM_TEMPERATURE_FACTOR.id]);
  const efficiency = valueFor(INVERTER_EFFICIENCY, scenario, overrides[INVERTER_EFFICIENCY.id]);
  const idle = valueFor(IDLE_WATTS, scenario, overrides[IDLE_WATTS.id]);
  const health = Math.min(1, Math.max(0.5, input.health));
  const capacityWh = nominalWh * health * temperature;
  const plan = input.plan ?? [];

  const steps: StepState[] = [];
  let drawn = 0;
  let cutoffMinute: number | null = null;

  for (let minute = 0; minute < outage.durationMinutes; minute += STEP_MINUTES) {
    const load = loadAt(input.appliances, outage.startMinute + minute, minute, plan, scenario, overrides);
    const dcWatts = load.averageWatts / efficiency + idle;
    const factor = rateFactor(nominalWh * health, RATED_HOUR[chemistry], exponent, dcWatts);
    const fraction = (dcWatts * (STEP_MINUTES / 60)) / (capacityWh * factor);

    if (drawn + fraction >= depth) {
      cutoffMinute = minute + ((depth - drawn) / fraction) * STEP_MINUTES;
      steps.push({ minute: minute + STEP_MINUTES, charge: 0, acWatts: load.averageWatts, running: load.running });
      break;
    }
    drawn += fraction;
    steps.push({ minute: minute + STEP_MINUTES, charge: 1 - drawn / depth, acWatts: load.averageWatts, running: load.running });
  }

  const last = steps.at(-1);
  return {
    scenario,
    usableWh: capacityWh * depth,
    steps,
    cutoffMinute,
    chargeAtEnd: cutoffMinute === null && last ? last.charge : 0,
  };
}

function chargeAt(run: ScenarioRun, minute: number): number {
  if (run.cutoffMinute !== null && minute >= run.cutoffMinute) return 0;
  const step = run.steps.find((s) => s.minute >= minute);
  return step ? step.charge : (run.steps.at(-1)?.charge ?? 1);
}

function peakWatts(input: NightInput, outage: Outage): number {
  let peak = 0;
  for (let minute = 0; minute < outage.durationMinutes; minute += STEP_MINUTES) {
    const load = loadAt(input.appliances, outage.startMinute + minute, minute, [], "likely", input.overrides ?? {});
    peak = Math.max(peak, load.peakWatts);
  }
  return peak;
}

export function runNight(input: NightInput): NightOutcome {
  const outage = findOutage(input.gridOff);
  if (!outage) return { kind: "no-outage" };

  const early = simulate(input, outage, "early");
  const likely = simulate(input, outage, "likely");
  const late = simulate(input, outage, "late");
  if (!early || !likely || !late) return { kind: "no-battery" };

  const plan = input.plan ?? [];
  const hours: HourRow[] = [];
  for (let minute = 0; minute < outage.durationMinutes; minute += 60) {
    const hourEnd = minute + 60;
    const afterCutoff = likely.cutoffMinute !== null && minute >= likely.cutoffMinute;
    const load = loadAt(input.appliances, outage.startMinute + minute, minute, [], "likely", input.overrides ?? {});
    const switchedOff = afterCutoff ? load.running : load.running.filter((id) => isSwitchedOff(id, minute, plan));
    const withPlan = loadAt(input.appliances, outage.startMinute + minute, minute, plan, "likely", input.overrides ?? {});
    hours.push({
      startMinute: outage.startMinute + minute,
      charge: { early: chargeAt(early, hourEnd), likely: chargeAt(likely, hourEnd), late: chargeAt(late, hourEnd) },
      acWatts: afterCutoff ? 0 : withPlan.averageWatts,
      afterCutoff,
      switchedOff,
    });
  }

  const limit = steadyLimitWatts(input.system, "likely", input.overrides ?? {});
  const peak = peakWatts(input, outage);
  const toLocal = (m: number | null): number | null => (m === null ? null : outage.startMinute + m);

  return {
    kind: "night",
    result: {
      outage,
      runs: { early, likely, late },
      cutoff: { early: toLocal(early.cutoffMinute), likely: toLocal(likely.cutoffMinute), late: toLocal(late.cutoffMinute) },
      reachesMorning: likely.cutoffMinute === null,
      chargeAtEnd: likely.chargeAtEnd,
      hours,
      peakWatts: peak,
      steadyLimitWatts: limit,
      trips: limit !== null && peak > limit,
      chemistry: { value: chemistryFor(input.system, "likely"), known: input.system.batteryChemistry !== null },
    },
  };
}
