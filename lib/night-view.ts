import { findOutage, runNight } from "@/engine/night";
import { planNight, type PlanResult } from "@/engine/plan";
import { nextQuestion, type QuestionResult } from "@/engine/question";
import { arrayPeakWatts, chargerHours, refillDay } from "@/engine/refill";
import type { DayHour } from "@/engine/solar";
import { checkSurge, type SurgeCheck } from "@/engine/surge";
import { SCENARIOS, type NightInput, type NightOutcome, type NightResult, type Scenario } from "@/engine/types";
import type { SunData } from "./nasa-power";

export interface RefillRange {
  /** Local minute the battery is full in the likely case, or null. */
  fullAt: number | null;
  /** Earliest and latest full time across scenarios, null where a scenario doesn't fill. */
  fullAtRange: { earliest: number | null; latest: number | null };
  chargeAtMidnight: number;
  chargeRange: { low: number; high: number };
  hourlyWatts: readonly number[];
}

export type RefillView =
  | { kind: "panels"; month: number; typical: RefillRange; poor: RefillRange }
  | { kind: "charger"; hours: number }
  | { kind: "none" }
  | { kind: "sun-missing" };

export interface NightView {
  input: NightInput;
  outcome: NightOutcome;
  plan: PlanResult;
  surge: SurgeCheck | null;
  question: QuestionResult;
  refill: RefillView;
}

function refillRange(input: NightInput, result: NightResult, day: readonly DayHour[]): RefillRange | null {
  const startHour = ((result.outage.startMinute + result.outage.durationMinutes) / 60) % 24;
  const runs = Object.fromEntries(
    SCENARIOS.map((scenario: Scenario) => [
      scenario,
      refillDay(
        { system: input.system, health: input.health, overrides: input.overrides ?? {}, startCharge: result.runs[scenario].chargeAtEnd, startHour },
        day,
        scenario,
      ),
    ]),
  );
  const likely = runs.likely;
  if (!likely) return null;
  const all = SCENARIOS.map((s) => runs[s]).filter((r) => r !== null && r !== undefined);
  const times = all.map((r) => r.fullAtMinute);
  const filled = times.filter((t): t is number => t !== null);
  const charges = all.map((r) => r.chargeAtMidnight);
  return {
    fullAt: likely.fullAtMinute,
    fullAtRange: {
      earliest: filled.length ? Math.min(...filled) : null,
      latest: filled.length === times.length ? Math.max(...filled) : null,
    },
    chargeAtMidnight: likely.chargeAtMidnight,
    chargeRange: { low: Math.min(...charges), high: Math.max(...charges) },
    hourlyWatts: likely.hourlyWatts,
  };
}

function refillView(input: NightInput, outcome: NightOutcome, sun: SunData | null, month: number): RefillView {
  if (outcome.kind !== "night") return { kind: "none" };
  const result = outcome.result;
  if (arrayPeakWatts(input.system) !== null) {
    const days = sun?.months.find((m) => m.month === month);
    if (!days) return { kind: "sun-missing" };
    const typical = refillRange(input, result, days.typical);
    const poor = refillRange(input, result, days.poor);
    if (!typical || !poor) return { kind: "none" };
    return { kind: "panels", month, typical, poor };
  }
  const hours = chargerHours({ system: input.system, health: input.health, startCharge: result.chargeAtEnd, startHour: 0 }, input.overrides ?? {});
  return hours === null ? { kind: "none" } : { kind: "charger", hours };
}

export function buildNightView(input: NightInput, sun: SunData | null, dontKnow: readonly string[], month: number): NightView {
  const outcome = runNight(input);
  const outage = findOutage(input.gridOff);
  return {
    input,
    outcome,
    plan: planNight(input),
    surge: outage ? checkSurge(input, outage) : null,
    question: nextQuestion(input, new Set(dontKnow)),
    refill: refillView(input, outcome, sun, month),
  };
}
