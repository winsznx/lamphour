import { describe, expect, it } from "vitest";
import { checkLabel, checkQuote, looksLikeQuote, printedNumbers, valueIsPrinted, type LabelModelOutput, type QuoteModelOutput } from "./extraction";

const field = (value: number, printed: string, extra: Partial<NonNullable<LabelModelOutput["watts"]>> = {}) => ({
  value,
  multiplier: "one" as const,
  printed,
  box: { left: 10, top: 20, right: 110, bottom: 50 },
  page: null,
  confidence: "clear" as const,
  ...extra,
});

const emptyLabel: LabelModelOutput = {
  isRatingLabel: true,
  applianceType: "fridge",
  name: "Fridge",
  watts: null,
  volts: null,
  amps: null,
  hertz: null,
  powerFactor: null,
  isInverterCompressor: null,
};

const image = { kind: "image" as const, photoId: "p1", width: 800, height: 600 };

describe("printed numbers", () => {
  it("reads a rating line", () => {
    expect(printedNumbers("220-240V ~ 50Hz 1.2A")).toEqual(expect.arrayContaining([220, 240, 50, 1.2]));
  });

  it("reads thousands separators in a price", () => {
    expect(valueIsPrinted(2450000, "₦2,450,000")).toBe(true);
  });

  it("reads a decimal comma", () => {
    expect(valueIsPrinted(1.2, "1,2A")).toBe(true);
  });

  it("rejects a value that isn't printed", () => {
    expect(valueIsPrinted(264, "220V 1.2A")).toBe(false);
  });
});

describe("label check", () => {
  it("keeps a value whose number is printed", () => {
    // #given the model read 1.2 A from "1.2A"
    const { read } = checkLabel({ ...emptyLabel, amps: field(1.2, "1.2A") }, image);
    // #then it reaches the review screen with its box
    expect(read.amps).toEqual({ value: 1.2, confidence: "clear", source: { kind: "image", photoId: "p1", box: [10, 20, 110, 50], printed: "1.2A" } });
  });

  it("drops a value that isn't in its printed characters", () => {
    // #given the model computed watts that the label doesn't print
    const { read, dropped } = checkLabel({ ...emptyLabel, watts: field(264, "220V 1.2A") }, image);
    // #then it never reaches the engine
    expect(read.watts).toBeNull();
    expect(dropped).toEqual(["watts"]);
  });

  it("applies the multiplier after checking the printed number", () => {
    const { read } = checkLabel({ ...emptyLabel, watts: field(0.15, "0.15kW", { multiplier: "thousand" }) }, image);
    expect(read.watts?.value).toBeCloseTo(150, 9);
  });

  it("clamps a box to the image and drops a degenerate one", () => {
    const { read } = checkLabel({ ...emptyLabel, hertz: field(50, "50Hz", { box: { left: 790, top: 10, right: 900, bottom: 10.5 } }) }, image);
    expect(read.hertz?.source.kind === "image" && read.hertz.source.box).toBeNull();
  });

  it("keeps an inverter compressor only when the label says inverter", () => {
    const said = checkLabel({ ...emptyLabel, isInverterCompressor: { ...field(0, "INVERTER"), value: true } }, image);
    const unsaid = checkLabel({ ...emptyLabel, isInverterCompressor: { ...field(0, "R600a 70g"), value: true } }, image);
    expect(said.read.isInverterCompressor?.value).toBe(true);
    expect(unsaid.read.isInverterCompressor).toBeNull();
  });

  it("drops an inverter compressor read from a label that says non-inverter", () => {
    // #given a model that read "NON-INVERTER" as an inverter compressor
    const output = { ...emptyLabel, isInverterCompressor: { ...field(0, "NON-INVERTER"), value: true } };
    // #when the printed text is checked
    const { read } = checkLabel(output, image);
    // #then the value is dropped
    expect(read.isInverterCompressor).toBeNull();
  });
});

const emptyQuote: QuoteModelOutput = {
  isQuote: true,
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

describe("quote check", () => {
  const text = "Good day sir. 3.5KVA inverter, 2 x 200AH tubular battery, total N2,450,000";
  const input = { kind: "text" as const, text };
  const textField = (value: number, printed: string, multiplier: "one" | "thousand" = "one") => ({
    value,
    multiplier,
    printed,
    box: null,
    page: null,
    confidence: "clear" as const,
  });

  it("finds the span of pasted text", () => {
    const { read } = checkQuote({ ...emptyQuote, inverterVA: textField(3.5, "3.5KVA", "thousand") }, input);
    expect(read.inverterVA).toEqual({ value: 3500, confidence: "clear", source: { kind: "text", start: 14, end: 20, printed: "3.5KVA" } });
  });

  it("drops a value whose printed characters aren't in the message", () => {
    const { read } = checkQuote({ ...emptyQuote, batteryAh: textField(220, "220Ah") }, input);
    expect(read.batteryAh).toBeNull();
  });

  it("keeps a chemistry only when its word is printed", () => {
    const kept = checkQuote({ ...emptyQuote, batteryChemistry: { value: "tubular_lead_acid", printed: "tubular", box: null, page: null, confidence: "clear" } }, input);
    expect(kept.read.batteryChemistry?.value).toBe("tubular_lead_acid");
  });

  it("needs an inverter and a battery to be a quote", () => {
    const { read } = checkQuote({ ...emptyQuote, inverterVA: textField(3.5, "3.5KVA", "thousand") }, input);
    expect(looksLikeQuote(read)).toBe(false);
  });
});
