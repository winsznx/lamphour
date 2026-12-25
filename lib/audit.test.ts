import { describe, expect, it } from "vitest";
import { DEMO_AUDIT } from "@/data/demo-flat/flat";
import { toEngineAppliance, toSystemQuote, type AuditAppliance, type AuditQuote } from "./audit";

function freezer(): AuditAppliance {
  const found = DEMO_AUDIT.appliances.find((a) => a.id === "freezer");
  if (!found) throw new Error("the sample flat has no freezer");
  return found;
}

function quoteA(): AuditQuote {
  const found = DEMO_AUDIT.quotes.find((q) => q.id === "quote-a");
  if (!found) throw new Error("the sample flat has no quote A");
  return found;
}

describe("only confirmed numbers reach the engine", () => {
  it("leaves a label's watts out until the person confirms them", () => {
    // #given a freezer whose label was read as 140 W, with nothing confirmed
    const unconfirmed = { ...freezer(), review: {} };
    // #when it is handed to the engine
    // #then the engine gets no watts and falls back to its typical range
    expect(toEngineAppliance(unconfirmed).watts).toBeNull();
  });

  it("uses the corrected value, not the read one", () => {
    // #given the person corrected 140 W to 160 W
    const corrected = { ...freezer(), review: { watts: { status: "corrected" as const, value: 160 } } };
    // #when it is handed to the engine
    // #then the engine gets 160
    expect(toEngineAppliance(corrected).watts).toBe(160);
  });

  it("leaves every read quote number out until it is confirmed", () => {
    // #given quote A as read, with no review
    const system = toSystemQuote({ ...quoteA(), review: {}, manual: {}, answers: {} });
    // #when it is handed to the engine
    // #then nothing read reaches it
    expect(Object.values(system).every((v) => v === null)).toBe(true);
  });
});
