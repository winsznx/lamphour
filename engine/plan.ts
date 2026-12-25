import { IDLE_WATTS, INVERTER_EFFICIENCY, valueFor } from "./assumptions";
import { applianceWatts, dutyCycle, runsAt } from "./load";
import { findOutage, loadAt, simulate, STEP_MINUTES } from "./night";
import type { NightInput, Outage, SwitchOff } from "./types";

export const MAX_SWITCH_OFFS = 4;
/** A plan has to leave this much usable charge at the end of the outage. Engineering judgement. */
export const PLAN_RESERVE = 0.05;

export type PlanResult =
  | { kind: "not-needed" }
  | { kind: "plan"; switchOffs: readonly SwitchOff[]; chargeAtEnd: number }
  | { kind: "cannot"; extraUsableKWh: number };

function reachesMorning(input: NightInput, outage: Outage, plan: readonly SwitchOff[]): number | null {
  const run = simulate({ ...input, plan }, outage, "likely");
  return run && run.cutoffMinute === null && run.chargeAtEnd >= PLAN_RESERVE ? run.chargeAtEnd : null;
}

function combinations<T>(items: readonly T[], size: number): T[][] {
  if (size === 0) return [[]];
  const out: T[][] = [];
  items.forEach((item, i) => {
    for (const rest of combinations(items.slice(i + 1), size - 1)) out.push([item, ...rest]);
  });
  return out;
}

/** Latest step at which this appliance can go off while the rest of the plan still reaches morning. */
function latestOff(input: NightInput, outage: Outage, plan: SwitchOff[], index: number): number {
  const maxStep = outage.durationMinutes / STEP_MINUTES;
  let lo = 0;
  let hi = maxStep;
  while (lo < hi) {
    const mid = Math.ceil((lo + hi) / 2);
    const trial = plan.map((s, i) => (i === index ? { ...s, atMinute: mid * STEP_MINUTES } : s));
    if (reachesMorning(input, outage, trial) !== null) lo = mid;
    else hi = mid - 1;
  }
  return lo * STEP_MINUTES;
}

/**
 * The fewest switch-offs, at the latest times, that carry the likely case to the end of the outage.
 * Locked appliances are never chosen. Ties go to the plan that keeps things on longest, then by id.
 */
export function planNight(input: NightInput): PlanResult {
  const outage = findOutage(input.gridOff);
  if (!outage) return { kind: "not-needed" };
  const base = { ...input, plan: [] };
  if (reachesMorning(base, outage, []) !== null) return { kind: "not-needed" };

  const overrides = input.overrides ?? {};
  const hoursOff = Array.from({ length: outage.durationMinutes / 60 }, (_, i) => (outage.startMinute / 60 + i) % 24);
  const candidates = input.appliances
    .filter((a) => !a.locked && hoursOff.some((h) => runsAt(a, h)))
    .map((a) => ({ id: a.id, watts: applianceWatts(a, "likely", overrides) * a.quantity * dutyCycle(a.type, "likely", overrides) }))
    .sort((a, b) => a.watts - b.watts || a.id.localeCompare(b.id));

  for (let size = 1; size <= Math.min(MAX_SWITCH_OFFS, candidates.length); size++) {
    let best: { plan: SwitchOff[]; score: number; charge: number } | null = null;
    for (const set of combinations(candidates, size)) {
      const plan: SwitchOff[] = set.map((c) => ({ applianceId: c.id, atMinute: 0 }));
      if (reachesMorning(base, outage, plan) === null) continue;
      for (let i = 0; i < plan.length; i++) {
        const current = plan[i];
        if (current) plan[i] = { applianceId: current.applianceId, atMinute: latestOff(base, outage, plan, i) };
      }
      const charge = reachesMorning(base, outage, plan) ?? 0;
      const score = plan.reduce((sum, s) => sum + s.atMinute, 0);
      if (!best || score > best.score || (score === best.score && charge > best.charge)) best = { plan, score, charge };
    }
    if (best) {
      const ordered = [...best.plan].sort((a, b) => a.atMinute - b.atMinute || a.applianceId.localeCompare(b.applianceId));
      return { kind: "plan", switchOffs: ordered, chargeAtEnd: best.charge };
    }
  }

  return { kind: "cannot", extraUsableKWh: shortfallKWh(base, outage) };
}

/** Usable energy the full night needs beyond the cutoff, in the likely case. */
function shortfallKWh(input: NightInput, outage: Outage): number {
  const run = simulate(input, outage, "likely");
  if (!run || run.cutoffMinute === null) return 0;
  const overrides = input.overrides ?? {};
  const efficiency = valueFor(INVERTER_EFFICIENCY, "likely", overrides[INVERTER_EFFICIENCY.id]);
  const idle = valueFor(IDLE_WATTS, "likely", overrides[IDLE_WATTS.id]);
  let wh = 0;
  for (let minute = Math.floor(run.cutoffMinute / STEP_MINUTES) * STEP_MINUTES; minute < outage.durationMinutes; minute += STEP_MINUTES) {
    const load = loadAt(input.appliances, outage.startMinute + minute, minute, [], "likely", overrides);
    wh += (load.averageWatts / efficiency + idle) * (STEP_MINUTES / 60);
  }
  return wh / 1000;
}
