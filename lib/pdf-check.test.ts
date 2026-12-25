import { describe, expect, it } from "vitest";
import { QUOTE_CROP_FIELDS } from "./crop-check";
import type { QuoteModelOutput } from "./extraction";
import { boxOnPage, confirmByPages, type PageLayout } from "./pdf-check";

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

describe("boxOnPage", () => {
  // A 600 x 800 point page with two runs of text, 12 points tall.
  const layout: PageLayout = {
    width: 600,
    height: 800,
    runs: [
      { str: "2 x 12V 200AH", x: 100, y: 700, width: 110, height: 12 },
      { str: "Total: N2,450,000", x: 100, y: 100, width: 170, height: 12 },
    ],
  };

  it("boxes the quoted characters inside a run, measured from the top left", () => {
    // #given "200AH", the last 5 of the run's 10 characters once spaces go
    // #when it is found on the page
    const box = boxOnPage(layout, "200 AH");
    // #then it covers the right half of the run, 88 to 100 points from the top
    expect(box).toEqual([155, 88, 210, 100]);
  });

  it("spans every run the quoted characters cross", () => {
    // #given characters that end one run and start the next
    // #then the box runs from "Total" at the left to the end of "200AH", and from the top run to the bottom one
    expect(boxOnPage(layout, "200AH Total")).toEqual([100, 88, 210, 700]);
  });

  it("gives no box when the characters aren't on the page", () => {
    expect(boxOnPage(layout, "220AH")).toBeNull();
  });
});
