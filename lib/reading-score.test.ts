import { describe, expect, it } from "vitest";
import { addScores, median, scoreLabel, scoreQuote, type LabelTruth, type QuoteTruth } from "./reading-score";
import type { LabelRead, QuoteRead, Source } from "./schemas";

const SOURCE: Source = { kind: "image", photoId: "p", box: [0, 0, 10, 10], printed: "x" };
const clear = <T,>(value: T) => ({ value, source: SOURCE, confidence: "clear" as const });

const FRIDGE_TRUTH: LabelTruth = { watts: null, volts: 220, amps: 2, hertz: 50, powerFactor: null, isInverterCompressor: true };

function label(change: Partial<LabelRead> = {}): LabelRead {
  return {
    applianceType: "fridge",
    name: "Fridge",
    watts: null,
    volts: clear(220),
    amps: clear(2),
    hertz: clear(50),
    powerFactor: null,
    isInverterCompressor: clear(true),
    ...change,
  };
}

describe("scoring a label read", () => {
  it("counts every printed field read exactly", () => {
    // #given a read that matches the label
    // #when it is scored
    const score = scoreLabel("fridge.jpg", FRIDGE_TRUTH, label());
    // #then all four printed fields are exact and nothing is invented
    expect({ printed: score.printed, exact: score.exact, invented: score.invented, misses: score.misses.length }).toEqual({ printed: 4, exact: 4, invented: 0, misses: 0 });
  });

  it("records a wrong value as a miss with what was printed", () => {
    const score = scoreLabel("fridge.jpg", FRIDGE_TRUTH, label({ amps: clear(2.5) }));
    expect(score.misses).toEqual([{ item: "fridge.jpg", field: "amps", printed: "2", read: "2.5", source: SOURCE }]);
  });

  it("counts a value for a field the label doesn't print as invented", () => {
    const score = scoreLabel("fridge.jpg", FRIDGE_TRUTH, label({ watts: clear(183) }));
    expect({ invented: score.invented, miss: score.misses[0]?.printed }).toEqual({ invented: 1, miss: "not printed" });
  });

  it("misses every printed field when the read failed", () => {
    const score = scoreLabel("fridge.jpg", FRIDGE_TRUTH, null);
    expect({ exact: score.exact, misses: score.misses.length }).toEqual({ exact: 0, misses: 4 });
  });
});

describe("scoring a quote read", () => {
  it("scores the battery type as a field", () => {
    // #given a listing that prints a tubular battery, read as lithium
    const truth: QuoteTruth = {
      inverterVA: 3500,
      inverterWatts: null,
      inverterSurgeWatts: null,
      batteryCount: 2,
      batteryVolts: 12,
      batteryAh: 200,
      batteryKWh: null,
      batteryChemistry: "tubular_lead_acid",
      panelCount: null,
      panelWatts: null,
      chargeControllerAmps: null,
      chargerAmps: null,
      totalPriceNaira: 1250000,
    };
    const read: QuoteRead = {
      inverterVA: clear(3500),
      inverterWatts: null,
      inverterSurgeWatts: null,
      batteryCount: clear(2),
      batteryVolts: clear(12),
      batteryAh: clear(200),
      batteryKWh: null,
      batteryChemistry: clear("lifepo4" as const),
      panelCount: null,
      panelWatts: null,
      chargeControllerAmps: null,
      chargerAmps: null,
      totalPriceNaira: clear(1250000),
    };
    // #when it is scored
    const score = scoreQuote("listing.txt", truth, read);
    // #then the type is the one miss
    expect(score.misses.map((m) => m.field)).toEqual(["batteryChemistry"]);
  });
});

describe("adding scores", () => {
  it("counts the items with no miss", () => {
    const total = addScores([scoreLabel("a", FRIDGE_TRUTH, label()), scoreLabel("b", FRIDGE_TRUTH, null)]);
    expect({ printed: total.printed, exact: total.exact, perfect: total.perfect }).toEqual({ printed: 8, exact: 4, perfect: 1 });
  });
});

describe("median", () => {
  it("takes the middle of an odd count and the mean of the middle two of an even one", () => {
    expect([median([3, 1, 2]), median([4, 1, 3, 2]), median([])]).toEqual([2, 2.5, null]);
  });
});
