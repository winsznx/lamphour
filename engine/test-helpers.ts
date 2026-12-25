import type { Appliance, ApplianceType, DayHours, SystemQuote } from "./types";

export function hours(from: number, to: number): DayHours {
  return Array.from({ length: 24 }, (_, h) => (from <= to ? h >= from && h < to : h >= from || h < to));
}

export const ALL_DAY: DayHours = Array.from({ length: 24 }, () => true);

export function appliance(id: string, type: ApplianceType, watts: number | null, extra: Partial<Appliance> = {}): Appliance {
  return {
    id,
    name: id,
    type,
    quantity: 1,
    watts,
    volts: null,
    amps: null,
    powerFactor: null,
    isInverterCompressor: null,
    runs: ALL_DAY,
    locked: false,
    ...extra,
  };
}

export const EMPTY_SYSTEM: SystemQuote = {
  inverterVA: null,
  inverterWatts: null,
  inverterSurgeWatts: null,
  batteryCount: null,
  batteryVolts: null,
  batteryAh: null,
  batteryKWh: null,
  batteryChemistry: null,
  panelCount: null,
  panelWatts: null,
  chargeControllerAmps: null,
  chargerAmps: null,
  totalPriceNaira: null,
};

export function system(extra: Partial<SystemQuote>): SystemQuote {
  return { ...EMPTY_SYSTEM, ...extra };
}
