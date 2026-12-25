import { describe, expect, it } from "vitest";
import { DEMO_AUDIT, DEMO_SUN } from "@/data/demo-flat/flat";
import { roundedClock, clock, percent } from "@/lib/format";
import { activeQuote, nightInput } from "@/lib/audit";
import { buildNightView, type NightView } from "@/lib/night-view";

const DECEMBER = 12;

function sampleNight(): NightView {
  const quote = activeQuote(DEMO_AUDIT);
  if (!quote) throw new Error("the sample flat has no active quote");
  return buildNightView(nightInput(DEMO_AUDIT, quote, false), DEMO_SUN, [], DECEMBER);
}

/** The numbers the README walks through for the sample flat on quote A. */
describe("the sample flat on quote A", () => {
  const view = sampleNight();
  const night = view.outcome.kind === "night" ? view.outcome.result : null;

  it("runs out at 04:50, with a range from 00:40 to reaching morning", () => {
    // #given the sample flat, grid off 22:00 to 06:00
    // #when the night is worked out
    // #then the likely cutoff is 04:50, the early one 00:40, and the late run lasts
    expect(night && {
      likely: night.cutoff.likely === null ? null : roundedClock(night.cutoff.likely),
      early: night.cutoff.early === null ? null : roundedClock(night.cutoff.early),
      late: night.cutoff.late,
    }).toEqual({ likely: "04:50", early: "00:40", late: null });
  });

  it("reaches 06:00 with 5% left by switching off the standing fan at 00:00 and the pump at 05:00", () => {
    // #given the same night
    const start = night?.outage.startMinute ?? 0;
    // #when the plan is worked out
    // #then two switch-offs carry it to morning with the reserve left
    expect(view.plan.kind === "plan" && {
      steps: view.plan.switchOffs.map((s) => [s.applianceId, clock(start + s.atMinute)]),
      left: percent(view.plan.chargeAtEnd),
    }).toEqual({ steps: [["fan-1", "00:00"], ["pump", "05:00"]], left: "5" });
  });

  it("asks for the battery type first, because it moves the cutoff most", () => {
    // #given the quote doesn't say what kind of battery it is
    // #when the unknowns are ranked
    // #then the battery type comes first
    expect(view.question.kind === "ask" && view.question.question.unknown.kind).toBe("batteryChemistry");
  });

  it("starts every motor on the 3.5 kVA inverter", () => {
    // #given the fridge, freezer and pump
    // #when the surge is checked
    // #then all three start, the pump being the hardest
    expect(view.surge && { starts: view.surge.motors.every((m) => m.starts), worst: view.surge.worst?.applianceId }).toEqual({ starts: true, worst: "pump" });
  });
});
