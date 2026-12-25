import t105 from "./fixtures/primary-source.json";
import spa from "./fixtures/spa-example.json";
import { findOutage, simulate } from "./night";
import { incidenceAngle, sunPosition } from "./solar";
import type { DayHours, NightInput } from "./types";

const ALL_DAY_HOURS: DayHours = Array.from({ length: 24 }, () => true);

/** The data sheet's conditions: full rated depth, rated temperature, no inverter in the way. */
const DATA_SHEET_CONDITIONS = {
  depthOfDischarge: 1,
  temperatureFactor: 1,
  inverterEfficiency: 1,
  idleWatts: 0,
};

export interface RuntimeCheck {
  currentAmps: number;
  publishedMinutes: number;
  engineMinutes: number;
  /** Signed, engine minus published, over published. */
  error: number;
}

/** Runtime of one T-105 at a constant current, worked out by the same code that draws the night. */
export function t105Minutes(currentAmps: number): number {
  const input: NightInput = {
    appliances: [
      {
        id: "load",
        name: "Load",
        type: "other",
        quantity: 1,
        watts: currentAmps * t105.battery.nominalVolts,
        volts: null,
        amps: null,
        powerFactor: null,
        isInverterCompressor: null,
        runs: ALL_DAY_HOURS,
        locked: false,
      },
    ],
    system: {
      inverterVA: null,
      inverterWatts: null,
      inverterSurgeWatts: null,
      batteryCount: 1,
      batteryVolts: t105.battery.nominalVolts,
      batteryAh: t105.battery.capacityAh["20"],
      batteryKWh: null,
      batteryChemistry: "tubular_lead_acid",
      panelCount: null,
      panelWatts: null,
      chargeControllerAmps: null,
      chargerAmps: null,
      totalPriceNaira: null,
    },
    gridOff: ALL_DAY_HOURS,
    health: 1,
    overrides: DATA_SHEET_CONDITIONS,
  };
  const outage = findOutage(input.gridOff);
  const run = outage ? simulate(input, outage, "likely") : null;
  if (!run || run.cutoffMinute === null) throw new Error("the T-105 check never reached its cutoff");
  return run.cutoffMinute;
}

export function primarySourceCheck(): { source: typeof t105.source; rows: RuntimeCheck[] } {
  return {
    source: t105.source,
    rows: t105.published.map(({ currentAmps, runtimeMinutes }) => {
      const engineMinutes = t105Minutes(currentAmps);
      return { currentAmps, publishedMinutes: runtimeMinutes, engineMinutes, error: (engineMinutes - runtimeMinutes) / runtimeMinutes };
    }),
  };
}

export interface AngleCheck {
  name: "zenith" | "azimuth" | "incidence" | "declination" | "equationOfTime";
  published: number;
  engine: number;
}

export function sunPositionCheck(): { source: typeof spa.source; rows: AngleCheck[] } {
  const sun = sunPosition(new Date(spa.inputs.utc), spa.inputs.latitude, spa.inputs.longitude);
  const incidence = incidenceAngle(sun, spa.inputs.surfaceSlope, 180 + spa.inputs.surfaceAzimuthRotationFromSouth);
  return {
    source: spa.source,
    rows: [
      { name: "zenith", published: spa.published.topocentricZenith, engine: sun.zenith },
      { name: "azimuth", published: spa.published.topocentricAzimuth, engine: sun.azimuth },
      { name: "incidence", published: spa.published.incidenceAngle, engine: incidence },
      { name: "declination", published: spa.published.declination, engine: sun.declination },
      { name: "equationOfTime", published: spa.published.equationOfTimeMinutes, engine: sun.equationOfTimeMinutes },
    ],
  };
}
