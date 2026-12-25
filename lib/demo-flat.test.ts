import { describe, expect, it } from "vitest";
import { DEMO_AUDIT, DEMO_SUN } from "@/data/demo-flat/flat";
import { activeQuote, nightInput } from "@/lib/audit";
import { clock, percent, roundedClock } from "@/lib/format";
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

  it("asks for the battery type first, because its answers move the cutoff by 70 minutes", () => {
    // #given the quote doesn't say what kind of battery it is
    // #when the unknowns are ranked
    // #then the battery type comes first, with its spread
    expect(view.question.kind === "ask" && { kind: view.question.question.unknown.kind, spread: Math.round(view.question.question.spreadMinutes) }).toEqual({
      kind: "batteryChemistry",
      spread: 70,
    });
  });

  it("refills by 12:10 on a typical December day and 12:50 on a poor one", () => {
    // #given the four 450 W panels and NASA POWER's Lagos days
    // #when the refill is worked out from the night's end
    // #then the battery is full by these times
    expect(view.refill.kind === "panels" && [view.refill.typical.fullAt, view.refill.poor.fullAt].map((m) => (m === null ? null : roundedClock(m)))).toEqual([
      "12:10",
      "12:50",
    ]);
  });

  it("starts every motor on the 3.5 kVA inverter, the pump needing 3,413 W of a 5,600 W surge limit", () => {
    // #given the fridge, freezer and pump
    // #when the surge is checked
    // #then all three start, the pump being the hardest
    const worst = view.surge?.worst;
    expect(view.surge && worst && {
      starts: view.surge.motors.every((m) => m.starts),
      worst: worst.applianceId,
      demand: Math.round(worst.demand.likely),
      limit: worst.limitWatts,
    }).toEqual({ starts: true, worst: "pump", demand: 3413, limit: 5600 });
  });
});
