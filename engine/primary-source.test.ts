import { describe, expect, it } from "vitest";
import fixture from "./fixtures/primary-source.json";
import { findOutage, simulate } from "./night";
import { ALL_DAY, appliance, system } from "./test-helpers";
import type { NightInput } from "./types";

const t105 = system({
  batteryCount: 1,
  batteryVolts: fixture.battery.nominalVolts,
  batteryAh: fixture.battery.capacityAh["20"],
  batteryChemistry: "tubular_lead_acid",
});

/** The data sheet's conditions: full rated depth, rated temperature, no inverter in the way. */
const DATA_SHEET_CONDITIONS = {
  depthOfDischarge: 1,
  temperatureFactor: 1,
  inverterEfficiency: 1,
  idleWatts: 0,
};

function engineMinutes(currentAmps: number): number {
  const watts = currentAmps * fixture.battery.nominalVolts;
  const input: NightInput = {
    appliances: [appliance("load", "other", watts)],
    system: t105,
    gridOff: ALL_DAY,
    health: 1,
    overrides: DATA_SHEET_CONDITIONS,
  };
  const outage = findOutage(input.gridOff);
  if (!outage) throw new Error("no outage");
  const run = simulate(input, outage, "likely");
  if (!run || run.cutoffMinute === null) throw new Error("no cutoff");
  return run.cutoffMinute;
}

describe("primary-source check: Trojan T-105 data sheet", () => {
  it.each(fixture.published)(
    "runtime at $currentAmps A is within 10% of the published $runtimeMinutes minutes",
    ({ currentAmps, runtimeMinutes }) => {
      const minutes = engineMinutes(currentAmps);
      expect(Math.abs(minutes - runtimeMinutes) / runtimeMinutes).toBeLessThanOrEqual(0.1);
    },
  );

  it("never gives a longer runtime for a larger current", () => {
    let previous = Number.POSITIVE_INFINITY;
    for (let amps = 15; amps <= 150; amps += 5) {
      const minutes = engineMinutes(amps);
      expect(minutes).toBeLessThanOrEqual(previous);
      previous = minutes;
    }
  });
});
