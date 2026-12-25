import { describe, expect, it } from "vitest";
import fixture from "./fixtures/primary-source.json";
import { constantDischargeMinutes, peukertCapacityAh, type LeadAcidRating } from "./battery";

const ratedHour = fixture.battery.ratedHour;
const rating: LeadAcidRating = {
  capacityAh: fixture.battery.capacityAh["20"],
  ratedHour,
  peukertExponent: 1.2,
};

function engineMinutes(currentAmps: number): number {
  return constantDischargeMinutes({
    rating,
    currentAmps,
    depthOfDischarge: 1,
    temperatureFactor: 1,
    healthFactor: 1,
    stepMinutes: 15,
  });
}

describe("primary-source check: Trojan T-105 data sheet", () => {
  it.each(fixture.published)(
    "runtime at $currentAmps A is within 10% of the published $runtimeMinutes minutes",
    ({ currentAmps, runtimeMinutes }) => {
      const minutes = engineMinutes(currentAmps);
      expect(Math.abs(minutes - runtimeMinutes) / runtimeMinutes).toBeLessThanOrEqual(0.1);
    },
  );

  it("gives back the rated capacity at the rated current", () => {
    expect(peukertCapacityAh(rating, rating.capacityAh / ratedHour)).toBeCloseTo(rating.capacityAh, 9);
  });

  it("gives less capacity at a faster discharge", () => {
    expect(peukertCapacityAh(rating, 75)).toBeLessThan(peukertCapacityAh(rating, 25));
  });

  it("never gives a longer runtime for a larger current", () => {
    let previous = Number.POSITIVE_INFINITY;
    for (let amps = 5; amps <= 150; amps += 5) {
      const minutes = engineMinutes(amps);
      expect(minutes).toBeLessThanOrEqual(previous);
      previous = minutes;
    }
  });
});
