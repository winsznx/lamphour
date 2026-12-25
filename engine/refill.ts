import {
  CHARGE_EFFICIENCY,
  DEPTH_OF_DISCHARGE,
  PANEL_INOCT,
  PANEL_TEMPERATURE_COEFFICIENT,
  ROOM_TEMPERATURE_FACTOR,
  SYSTEM_LOSSES,
  valueFor,
} from "./assumptions";
import type { Overrides } from "./load";
import { bankVolts, chemistryFor, nominalBatteryWh } from "./night";
import type { DayHour } from "./solar";
import type { Scenario, SystemQuote } from "./types";

export interface PanelAssumptions {
  temperatureCoefficient: number;
  inoct: number;
  losses: number;
}

export function panelAssumptions(scenario: Scenario, overrides: Overrides = {}): PanelAssumptions {
  return {
    temperatureCoefficient: valueFor(PANEL_TEMPERATURE_COEFFICIENT, scenario, overrides[PANEL_TEMPERATURE_COEFFICIENT.id]),
    inoct: valueFor(PANEL_INOCT, scenario, overrides[PANEL_INOCT.id]),
    losses: valueFor(SYSTEM_LOSSES, scenario, overrides[SYSTEM_LOSSES.id]),
  };
}

/** Steady-state cell temperature from the installed operating cell temperature, at 800 W/m² and 20°C air. */
export function cellTemperature(airTemperature: number, poa: number, inoct: number): number {
  return airTemperature + ((inoct - 20) / 800) * poa;
}

/** DC output of the array, PVWatts' module model (eq. 8) with system losses. */
export function panelWatts(peakWatts: number, hour: DayHour, panel: PanelAssumptions): number {
  if (hour.poa <= 0) return 0;
  const cell = cellTemperature(hour.airTemperature, hour.poa, panel.inoct);
  const dc = peakWatts * (hour.poa / 1000) * (1 + (panel.temperatureCoefficient / 100) * (cell - 25));
  return Math.max(0, dc * (1 - panel.losses));
}

export function arrayPeakWatts(system: SystemQuote): number | null {
  if (system.panelWatts === null) return null;
  return system.panelWatts * (system.panelCount ?? 1);
}

export interface RefillRun {
  /** Local minute of day the battery is full, or null if it isn't full by midnight. */
  fullAtMinute: number | null;
  /** Usable charge at midnight, 0 to 1. */
  chargeAtMidnight: number;
  /** Watts into the battery for each local hour. */
  hourlyWatts: readonly number[];
}

export interface RefillInput {
  system: SystemQuote;
  health: number;
  overrides?: Overrides;
  /** Usable charge when the refill starts. */
  startCharge: number;
  /** Local hour the refill starts. */
  startHour: number;
}

export function usableWh(system: SystemQuote, health: number, scenario: Scenario, overrides: Overrides = {}): number | null {
  const nominal = nominalBatteryWh(system);
  if (nominal === null) return null;
  const chemistry = chemistryFor(system, scenario);
  const depth = valueFor(DEPTH_OF_DISCHARGE[chemistry], scenario, overrides[DEPTH_OF_DISCHARGE[chemistry].id]);
  const temperature = valueFor(ROOM_TEMPERATURE_FACTOR, scenario, overrides[ROOM_TEMPERATURE_FACTOR.id]);
  return nominal * Math.min(1, Math.max(0.5, health)) * temperature * depth;
}

/** Refill from panels over one day. Daytime loads are not taken off; the refill is the panels' best case. */
export function refillDay(input: RefillInput, day: readonly DayHour[], scenario: Scenario): RefillRun | null {
  const overrides = input.overrides ?? {};
  const peak = arrayPeakWatts(input.system);
  const capacity = usableWh(input.system, input.health, scenario, overrides);
  if (peak === null || capacity === null || capacity <= 0) return null;

  const chemistry = chemistryFor(input.system, scenario);
  const efficiency = valueFor(CHARGE_EFFICIENCY[chemistry], scenario, overrides[CHARGE_EFFICIENCY[chemistry].id]);
  const panel = panelAssumptions(scenario, overrides);
  const volts = bankVolts(input.system);
  const controllerCap = input.system.chargeControllerAmps !== null && volts !== null ? input.system.chargeControllerAmps * volts : Infinity;

  const hourlyWatts = day.map((hour) => Math.min(panelWatts(peak, hour, panel), controllerCap) * efficiency);
  let charge = Math.min(1, Math.max(0, input.startCharge));
  let fullAtMinute: number | null = charge >= 1 ? input.startHour * 60 : null;

  for (let h = input.startHour; h < 24 && fullAtMinute === null; h++) {
    const gained = (hourlyWatts[h] ?? 0) / capacity;
    if (gained > 0 && charge + gained >= 1) {
      fullAtMinute = h * 60 + ((1 - charge) / gained) * 60;
      charge = 1;
    } else {
      charge += gained;
    }
  }
  return { fullAtMinute, chargeAtMidnight: Math.min(1, charge), hourlyWatts };
}

/** Hours for the grid charger to refill the battery from a given usable charge, likely case. */
export function chargerHours(input: RefillInput, overrides: Overrides = {}): number | null {
  const volts = bankVolts(input.system);
  const capacity = usableWh(input.system, input.health, "likely", overrides);
  if (input.system.chargerAmps === null || volts === null || capacity === null) return null;
  const chemistry = chemistryFor(input.system, "likely");
  const efficiency = valueFor(CHARGE_EFFICIENCY[chemistry], "likely", overrides[CHARGE_EFFICIENCY[chemistry].id]);
  const watts = input.system.chargerAmps * volts * efficiency;
  if (watts <= 0) return null;
  return ((1 - Math.min(1, Math.max(0, input.startCharge))) * capacity) / watts;
}
