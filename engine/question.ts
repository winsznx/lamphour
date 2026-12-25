import { TYPICAL_WATTS, wattsBasis } from "./load";
import { findOutage, simulate } from "./night";
import { CHEMISTRIES, type Appliance, type Chemistry, type NightInput } from "./types";

/** Below this spread in minutes, no question is asked. */
export const QUESTION_THRESHOLD_MINUTES = 20;

export type Unknown =
  | { kind: "batteryChemistry"; options: readonly Chemistry[] }
  | { kind: "applianceWatts"; applianceId: string };

export interface RankedUnknown {
  unknown: Unknown;
  /** Local minute of day of the earliest and latest cutoff across the answers. */
  earliestMinute: number;
  latestMinute: number;
  spreadMinutes: number;
}

export type QuestionResult = { kind: "ask"; question: RankedUnknown } | { kind: "settled" } | { kind: "no-night" };

function runtime(input: NightInput): number | null {
  const outage = findOutage(input.gridOff);
  if (!outage) return null;
  const run = simulate(input, outage, "likely");
  if (!run) return null;
  return run.cutoffMinute ?? outage.durationMinutes;
}

function withAppliance(input: NightInput, appliance: Appliance, watts: number): NightInput {
  return { ...input, appliances: input.appliances.map((a) => (a.id === appliance.id ? { ...a, watts } : a)) };
}

export function listUnknowns(input: NightInput): Unknown[] {
  const unknowns: Unknown[] = [];
  if (input.system.batteryChemistry === null) unknowns.push({ kind: "batteryChemistry", options: CHEMISTRIES });
  for (const appliance of input.appliances) {
    if (wattsBasis(appliance) === "typical") unknowns.push({ kind: "applianceWatts", applianceId: appliance.id });
  }
  return unknowns;
}

function alternatives(input: NightInput, unknown: Unknown): NightInput[] {
  if (unknown.kind === "batteryChemistry") {
    return unknown.options.map((batteryChemistry) => ({ ...input, system: { ...input.system, batteryChemistry } }));
  }
  const appliance = input.appliances.find((a) => a.id === unknown.applianceId);
  if (!appliance) return [];
  const typical = TYPICAL_WATTS[appliance.type];
  return [withAppliance(input, appliance, typical.low), withAppliance(input, appliance, typical.high)];
}

/** Ranks every unknown by how far its answers move the likely cutoff. No model call. */
export function rankUnknowns(input: NightInput): RankedUnknown[] {
  const outage = findOutage(input.gridOff);
  if (!outage) return [];
  const ranked: RankedUnknown[] = [];
  for (const unknown of listUnknowns(input)) {
    const runtimes = alternatives(input, unknown)
      .map(runtime)
      .filter((m): m is number => m !== null);
    if (runtimes.length === 0) continue;
    const earliest = Math.min(...runtimes);
    const latest = Math.max(...runtimes);
    ranked.push({
      unknown,
      earliestMinute: outage.startMinute + earliest,
      latestMinute: outage.startMinute + latest,
      spreadMinutes: latest - earliest,
    });
  }
  return ranked.sort((a, b) => b.spreadMinutes - a.spreadMinutes);
}

export function nextQuestion(input: NightInput, answered: ReadonlySet<string> = new Set()): QuestionResult {
  if (!findOutage(input.gridOff)) return { kind: "no-night" };
  const top = rankUnknowns(input).find((r) => !answered.has(unknownKey(r.unknown)));
  if (!top || top.spreadMinutes < QUESTION_THRESHOLD_MINUTES) return { kind: "settled" };
  return { kind: "ask", question: top };
}

export function unknownKey(unknown: Unknown): string {
  return unknown.kind === "batteryChemistry" ? "batteryChemistry" : `applianceWatts:${unknown.applianceId}`;
}
