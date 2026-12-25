import {
  AC_DUTY_CYCLE,
  APPLIANCE_POWER_FACTOR,
  COMPRESSOR_DUTY_CYCLE,
  valueFor,
  type Assumption,
  type Source,
} from "./assumptions";
import type { Appliance, ApplianceType, Scenario } from "./types";

export type Overrides = Readonly<Partial<Record<string, number>>>;

export interface TypicalWatts {
  low: number;
  likely: number;
  high: number;
}

/** Used only for appliances added by hand, shown as "typical, not from your label". */
export const TYPICAL_WATTS: Record<ApplianceType, TypicalWatts> = {
  fridge: { low: 100, likely: 150, high: 250 },
  freezer: { low: 120, likely: 200, high: 300 },
  fan: { low: 45, likely: 70, high: 100 },
  tv: { low: 50, likely: 100, high: 150 },
  light: { low: 5, likely: 10, high: 20 },
  ac: { low: 750, likely: 1000, high: 1500 },
  pump: { low: 370, likely: 750, high: 1100 },
  iron: { low: 1000, likely: 1200, high: 2000 },
  microwave: { low: 800, likely: 1000, high: 1300 },
  washing_machine: { low: 300, likely: 500, high: 700 },
  laptop: { low: 40, likely: 60, high: 90 },
  charger: { low: 5, likely: 10, high: 20 },
  other: { low: 50, likely: 100, high: 200 },
};

export const TYPICAL_WATTS_SOURCE: Source = {
  kind: "judgement",
  title: "Engineering judgement",
  detail: "Ratings common on appliances sold in Lagos. Used only until a label is read or a number is typed.",
};

export type WattsBasis = "label" | "volts-amps" | "typical";

export function wattsBasis(appliance: Appliance): WattsBasis {
  if (appliance.watts !== null) return "label";
  if (appliance.volts !== null && appliance.amps !== null) return "volts-amps";
  return "typical";
}

function typicalValue(type: ApplianceType, scenario: Scenario): number {
  const typical = TYPICAL_WATTS[type];
  if (scenario === "likely") return typical.likely;
  return scenario === "early" ? typical.high : typical.low;
}

/** Running watts for one unit of the appliance. */
export function applianceWatts(appliance: Appliance, scenario: Scenario, overrides: Overrides = {}): number {
  if (appliance.watts !== null) return appliance.watts;
  if (appliance.volts !== null && appliance.amps !== null) {
    const pf = appliance.powerFactor ?? valueFor(APPLIANCE_POWER_FACTOR, scenario, overrides[APPLIANCE_POWER_FACTOR.id]);
    return appliance.volts * appliance.amps * pf;
  }
  return typicalValue(appliance.type, scenario);
}

export function dutyCycleAssumption(type: ApplianceType): Assumption | null {
  if (type === "fridge" || type === "freezer") return COMPRESSOR_DUTY_CYCLE;
  if (type === "ac") return AC_DUTY_CYCLE;
  return null;
}

export function dutyCycle(type: ApplianceType, scenario: Scenario, overrides: Overrides = {}): number {
  const assumption = dutyCycleAssumption(type);
  return assumption ? valueFor(assumption, scenario, overrides[assumption.id]) : 1;
}

export function isMotor(type: ApplianceType): boolean {
  return type === "fridge" || type === "freezer" || type === "ac" || type === "pump" || type === "washing_machine";
}

export function runsAt(appliance: Appliance, localHour: number): boolean {
  return appliance.runs[((localHour % 24) + 24) % 24] === true;
}
