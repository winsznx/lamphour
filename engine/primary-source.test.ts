import { describe, expect, it } from "vitest";
import { primarySourceCheck, sunPositionCheck, t105Minutes } from "./evidence";

describe("primary-source check: Trojan T-105 data sheet", () => {
  it.each(primarySourceCheck().rows)("runtime at $currentAmps A is within 10% of the published $publishedMinutes minutes", ({ error }) => {
    expect(Math.abs(error)).toBeLessThanOrEqual(0.1);
  });

  it("never gives a longer runtime for a larger current", () => {
    let previous = Number.POSITIVE_INFINITY;
    for (let amps = 15; amps <= 150; amps += 5) {
      const minutes = t105Minutes(amps);
      expect(minutes).toBeLessThanOrEqual(previous);
      previous = minutes;
    }
  });
});

describe("the evidence page's sun position check", () => {
  it("reports every angle within a tenth of a degree", () => {
    for (const row of sunPositionCheck().rows) expect(Math.abs(row.engine - row.published)).toBeLessThan(0.1);
  });
});
