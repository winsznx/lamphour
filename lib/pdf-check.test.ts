import { describe, expect, it } from "vitest";
import { QUOTE_CROP_FIELDS } from "./crop-check";
import type { QuoteModelOutput } from "./extraction";
import { confirmByPages } from "./pdf-check";

const number = (value: number, printed: string, page: number) => ({
  value,
  multiplier: "one" as const,
  printed,
  box: null,
  page,
  confidence: "clear" as const,
});

const empty: QuoteModelOutput = {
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

const pages = ["QUOTATION\n1 x 3.5 KVA Hybrid Inverter\n2 x 12V 200AH Tubular Battery", "Total: N2,450,000"];

describe("confirmByPages", () => {
  it("keeps values printed on the page the model named, whatever the spacing", () => {
    // #given values that are on their pages
    const output = { ...empty, batteryAh: number(200, "200AH", 1), totalPriceNaira: number(2450000, "N2,450,000", 2) };
    // #when checked against the text layer
    const { refused } = confirmByPages(output, QUOTE_CROP_FIELDS, pages);
    // #then both stay
    expect(refused).toEqual([]);
  });

  it("refuses a planted value that isn't in the PDF's text", () => {
    // #given a battery size the PDF doesn't print
    const output = { ...empty, batteryAh: number(220, "220AH", 1) };
    // #when checked
    const { output: confirmed, refused } = confirmByPages(output, QUOTE_CROP_FIELDS, pages);
    // #then it is refused
    expect([confirmed.batteryAh, refused]).toEqual([null, ["batteryAh"]]);
  });

  it("refuses a real value cited on the wrong page", () => {
    // #given the price, said to be on page 1
    const output = { ...empty, totalPriceNaira: number(2450000, "N2,450,000", 1) };
    // #when checked
    // #then the source would be wrong, so it is refused
    expect(confirmByPages(output, QUOTE_CROP_FIELDS, pages).refused).toEqual(["totalPriceNaira"]);
  });
});
