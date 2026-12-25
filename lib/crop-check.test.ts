import { describe, expect, it } from "vitest";
import { confirmByCrops, cropRect, cropTargets, LABEL_CROP_FIELDS } from "./crop-check";
import type { LabelModelOutput } from "./extraction";

const number = (value: number, printed: string, box = { left: 600, top: 800, right: 780, bottom: 860 }) => ({
  value,
  multiplier: "one" as const,
  printed,
  box,
  page: null,
  confidence: "clear" as const,
});

const label: LabelModelOutput = {
  isRatingLabel: true,
  applianceType: "fridge",
  name: "Fridge",
  watts: number(150, "150W"),
  volts: number(220, "220-240V~", { left: 680, top: 330, right: 990, bottom: 380 }),
  amps: null,
  hertz: null,
  powerFactor: null,
  isInverterCompressor: null,
};

describe("cropRect", () => {
  it("grows the box by a margin and keeps it inside the photo", () => {
    // #given a box near the right edge of a 1000 x 1000 photo
    // #when the crop is made
    const rect = cropRect([900, 100, 990, 140], 1000, 1000);
    // #then it has a margin on every side but stops at the edge
    expect(rect).toEqual({ left: 876, top: 86, width: 124, height: 68 });
  });
});

describe("cropTargets", () => {
  it("makes one crop for each value that has a box", () => {
    // #given a label read with two boxed values
    // #when crops are planned
    const targets = cropTargets(label, LABEL_CROP_FIELDS, 1600, 1200);
    // #then watts and volts each get one
    expect(targets.map((t) => t.field)).toEqual(["watts", "volts"]);
  });
});

describe("confirmByCrops", () => {
  it("refuses a planted wrong value that its own crop doesn't show", () => {
    // #given a read that says 180 W where the crop, read alone, says 150 W
    const planted = { ...label, watts: number(180, "180W") };
    const crops = new Map([
      ["watts", "INPUT POWER: 150W"],
      ["volts", "RATED VOLTAGE: 220-240V~"],
    ] as const);
    // #when the read is checked against its crops
    const { output, refused } = confirmByCrops(planted, LABEL_CROP_FIELDS, crops);
    // #then the planted value is refused and the true one kept
    expect([output.watts, output.volts?.value, refused]).toEqual([null, 220, ["watts"]]);
  });

  it("refuses a value whose crop couldn't be read at all", () => {
    // #given no reading for the watts crop
    const crops = new Map([["volts", "220-240V~"]] as const);
    // #when checked
    const { refused } = confirmByCrops(label, LABEL_CROP_FIELDS, crops);
    // #then watts is refused rather than trusted
    expect(refused).toEqual(["watts"]);
  });

  it("keeps the inverter flag only when its crop says inverter and not non-inverter", () => {
    // #given an inverter flag whose crop reads non-inverter
    const flagged = { ...label, watts: null, volts: null, isInverterCompressor: { value: true, printed: "INVERTER", box: { left: 1, top: 1, right: 90, bottom: 20 }, page: null, confidence: "clear" as const } };
    // #when checked against that crop
    const { refused } = confirmByCrops(flagged, LABEL_CROP_FIELDS, new Map([["isInverterCompressor", "NON-INVERTER COMPRESSOR"]] as const));
    // #then the flag is refused
    expect(refused).toEqual(["isInverterCompressor"]);
  });
});
