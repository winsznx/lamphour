export const CHEMISTRIES = ["tubular_lead_acid", "agm_gel", "lifepo4"] as const;
export type Chemistry = (typeof CHEMISTRIES)[number];

export const APPLIANCE_TYPES = [
  "fridge",
  "freezer",
  "fan",
  "tv",
  "light",
  "ac",
  "pump",
  "iron",
  "microwave",
  "washing_machine",
  "laptop",
  "charger",
  "other",
] as const;
export type ApplianceType = (typeof APPLIANCE_TYPES)[number];

/** 24 entries, index h is the local hour starting at h:00. */
export type DayHours = readonly boolean[];

export interface Appliance {
  id: string;
  name: string;
  type: ApplianceType;
  quantity: number;
  /** Confirmed values from the label or typed by the person. null means not known. */
  watts: number | null;
  volts: number | null;
  amps: number | null;
  powerFactor: number | null;
  isInverterCompressor: boolean | null;
  runs: DayHours;
  locked: boolean;
}

export interface SystemQuote {
  inverterVA: number | null;
  inverterWatts: number | null;
  inverterSurgeWatts: number | null;
  batteryCount: number | null;
  batteryVolts: number | null;
  batteryAh: number | null;
  batteryKWh: number | null;
  batteryChemistry: Chemistry | null;
  panelCount: number | null;
  panelWatts: number | null;
  chargeControllerAmps: number | null;
  chargerAmps: number | null;
  totalPriceNaira: number | null;
}

/** Which end of every uncertain assumption a run uses. "early" is the end that runs out soonest. */
export type Scenario = "early" | "likely" | "late";
export const SCENARIOS: readonly Scenario[] = ["early", "likely", "late"];

export interface SwitchOff {
  applianceId: string;
  /** Minutes after the outage starts. */
  atMinute: number;
}

export interface NightInput {
  appliances: readonly Appliance[];
  system: SystemQuote;
  gridOff: DayHours;
  /** Share of the label capacity the battery still holds, 0.5 to 1. */
  health: number;
  /** Assumption values the person set on /how, by assumption id. */
  overrides?: Readonly<Partial<Record<string, number>>>;
  plan?: readonly SwitchOff[];
}

export interface Outage {
  /** Local minute of day the outage starts, a multiple of 60. */
  startMinute: number;
  durationMinutes: number;
}

export interface StepState {
  /** Minutes after the outage starts, at the end of the step. */
  minute: number;
  /** Usable charge left, 1 is full and 0 is the cutoff. */
  charge: number;
  acWatts: number;
  running: readonly string[];
}

export interface ScenarioRun {
  scenario: Scenario;
  usableWh: number;
  steps: readonly StepState[];
  /** Minutes after the outage starts when the cutoff is reached, or null if the outage ends first. */
  cutoffMinute: number | null;
  /** Usable charge left at the end of the outage, 0 if it cut off. */
  chargeAtEnd: number;
}

export interface HourRow {
  /** Local minute of day the hour starts. */
  startMinute: number;
  charge: { early: number; likely: number; late: number };
  acWatts: number;
  afterCutoff: boolean;
  switchedOff: readonly string[];
}

export type NightOutcome =
  | { kind: "no-outage" }
  | { kind: "no-battery" }
  | { kind: "night"; result: NightResult };

export interface NightResult {
  outage: Outage;
  runs: Record<Scenario, ScenarioRun>;
  /** Local minute of day, possibly past 1440 when the night crosses midnight. */
  cutoff: { early: number | null; likely: number | null; late: number | null };
  reachesMorning: boolean;
  chargeAtEnd: number;
  hours: readonly HourRow[];
  /** The most the running appliances draw at one moment, without the plan. */
  peakWatts: number;
  /** The inverter's steady rating in watts, or null if the quote gives neither watts nor VA. */
  steadyLimitWatts: number | null;
  trips: boolean;
  chemistry: { value: Chemistry; known: boolean };
}
