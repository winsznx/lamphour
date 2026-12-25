import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { copy } from "@/content/copy";
import { DEMO_AUDIT } from "@/data/demo-flat/flat";

vi.mock("@/lib/night-view", () => ({
  buildNightView: () => {
    throw new Error("planted engine failure");
  },
}));
vi.spyOn(console, "error").mockImplementation(() => undefined);

const { NightScreen } = await import("./night-screen");

describe("the night screen when the engine fails", () => {
  it("says so and keeps the person's data safe", () => {
    // #given an engine that throws
    // #when the night renders
    const html = renderToStaticMarkup(
      <NightScreen audit={DEMO_AUDIT} month={12} onChange={() => undefined} links={{ compare: "", schedule: "", how: "", addQuote: "", markHours: "" }} />,
    );
    // #then the engine error state shows
    expect(html).toContain(copy.night.engineError);
  });
});
