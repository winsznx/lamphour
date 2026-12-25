import { describe, expect, it } from "vitest";
import { DEPTH_OF_DISCHARGE, PEUKERT_EXPONENT } from "./assumptions";
import { applianceWatts, dutyCycle } from "./load";
import { bankVolts, chemistryFor, findOutage, nominalBatteryWh, rateFactor, runNight, simulate, steadyLimitWatts } from "./night";
import { planNight } from "./plan";
import { nextQuestion, unknownKey } from "./question";
import { arrayPeakWatts, cellTemperature, chargerHours, panelWatts, refillDay } from "./refill";
import { checkSurge } from "./surge";
import { appliance, hours, system } from "./test-helpers";
import type { NightInput, NightResult } from "./types";

const LAGOS_NIGHT = hours(22, 6);

const flatQuote = system({
  inverterVA: 2000,
  batteryCount: 2,
  batteryVolts: 12,
  batteryAh: 200,
  batteryChemistry: "tubular_lead_acid",
  panelCount: 4,
  panelWatts: 400,
  chargeControllerAmps: 40,
  chargerAmps: 20,
});

function flat(extra: Partial<NightInput> = {}): NightInput {
  return {
    appliances: [
      appliance("fridge", "fridge", 150),
      appliance("fan", "fan", 70, { quantity: 2 }),
      appliance("tv", "tv", 100, { runs: hours(22, 24) }),
      appliance("lights", "light", 10, { quantity: 4, runs: hours(22, 24) }),
    ],
    system: flatQuote,
    gridOff: LAGOS_NIGHT,
    health: 1,
    ...extra,
  };
}

function night(input: NightInput): NightResult {
  const outcome = runNight(input);
  if (outcome.kind !== "night") throw new Error(`expected a night, got ${outcome.kind}`);
  return outcome.result;
}

describe("the outage", () => {
  it("finds a night that crosses midnight", () => {
    // #given the grid is off from 22:00 to 06:00
    // #when the outage is found
    const outage = findOutage(LAGOS_NIGHT);
    // #then it starts at 22:00 and lasts eight hours
    expect(outage).toEqual({ startMinute: 22 * 60, durationMinutes: 8 * 60 });
  });

  it("finds nothing when the grid never goes off", () => {
    expect(findOutage(hours(0, 0))).toBeNull();
  });

  it("reports a night with no off hours", () => {
    expect(runNight(flat({ gridOff: hours(0, 0) })).kind).toBe("no-outage");
  });

  it("reports a quote with no battery size", () => {
    expect(runNight(flat({ system: system({ inverterVA: 2000 }) })).kind).toBe("no-battery");
  });
});

describe("5.4 appliance watts", () => {
  it("uses the label watts when printed", () => {
    expect(applianceWatts(appliance("a", "tv", 120), "likely")).toBe(120);
  });

  it("uses volts x amps x power factor when watts aren't printed", () => {
    // #given a label printing 220 V and 1.2 A only
    const label = appliance("a", "fridge", null, { volts: 220, amps: 1.2 });
    // #then the likely watts use a power factor of 0.8
    expect(applianceWatts(label, "likely")).toBeCloseTo(220 * 1.2 * 0.8, 9);
  });

  it("uses the printed power factor over the default", () => {
    expect(applianceWatts(appliance("a", "fridge", null, { volts: 220, amps: 1.2, powerFactor: 1 }), "likely")).toBeCloseTo(264, 9);
  });
});

describe("5.4 average draw", () => {
  it("runs a fridge at a 0.40 duty cycle, 0.30 to 0.60", () => {
    expect([dutyCycle("fridge", "late"), dutyCycle("fridge", "likely"), dutyCycle("fridge", "early")]).toEqual([0.3, 0.4, 0.6]);
  });

  it("runs a fan all the time", () => {
    expect(dutyCycle("fan", "early")).toBe(1);
  });
});

describe("5.4 inverter steady limit", () => {
  it("uses the quote's watts", () => {
    expect(steadyLimitWatts(system({ inverterWatts: 1600, inverterVA: 2000 }), "likely")).toBe(1600);
  });

  it("uses VA x 0.8 when the quote gives VA only", () => {
    expect(steadyLimitWatts(system({ inverterVA: 2000 }), "likely")).toBeCloseTo(1600, 9);
  });
});

describe("5.4 battery draw and usable energy", () => {
  it("adds inverter losses and idle draw to the AC load", () => {
    // #given one 450 W load on a 2.4 kWh lithium bank with no rate loss
    const input = flat({
      appliances: [appliance("load", "other", 450)],
      system: system({ batteryVolts: 24, batteryAh: 100, batteryChemistry: "lifepo4" }),
      gridOff: hours(0, 24),
      overrides: { peukertExponent: 1, depthOfDischarge: 1, temperatureFactor: 1 },
    });
    const outage = findOutage(input.gridOff);
    if (!outage) throw new Error("no outage");
    // #when it runs
    const run = simulate(input, outage, "likely");
    // #then it lasts 2400 Wh / (450 / 0.9 + 25) W
    expect(run?.cutoffMinute).toBeCloseTo((2400 / (450 / 0.9 + 25)) * 60, 6);
  });

  it("counts every battery in the bank", () => {
    expect(nominalBatteryWh(flatQuote)).toBe(2 * 12 * 200);
    expect(bankVolts(flatQuote)).toBe(24);
  });

  it("prefers the quote's kWh when printed", () => {
    expect(nominalBatteryWh(system({ batteryKWh: 5, batteryVolts: 12, batteryAh: 100 }))).toBe(5000);
  });

  it("uses half a lead-acid battery and 85% of a lithium one by default", () => {
    expect(DEPTH_OF_DISCHARGE.tubular_lead_acid.likely).toBe(0.5);
    expect(DEPTH_OF_DISCHARGE.lifepo4.likely).toBe(0.85);
  });

  it("scales usable energy with battery health", () => {
    const full = night(flat()).runs.likely.usableWh;
    const tired = night(flat({ health: 0.7 })).runs.likely.usableWh;
    expect(tired / full).toBeCloseTo(0.7, 9);
  });

  it("scales usable energy with the room temperature factor", () => {
    // #given the same flat at full temperature capacity and at 95%
    const warm = night(flat({ overrides: { temperatureFactor: 1 } })).runs.likely.usableWh;
    const cool = night(flat({ overrides: { temperatureFactor: 0.95 } })).runs.likely.usableWh;
    // #then usable energy falls by the same share
    expect(cool / warm).toBeCloseTo(0.95, 9);
  });
});

describe("5.4 rate factor", () => {
  it("loses capacity when a lead-acid battery is drained faster than its rated hour", () => {
    expect(rateFactor(2400, 20, PEUKERT_EXPONENT.tubular_lead_acid.likely, 480)).toBeLessThan(0.8);
  });

  it("barely loses capacity on lithium", () => {
    expect(rateFactor(2400, 5, PEUKERT_EXPONENT.lifepo4.likely, 2400)).toBeGreaterThan(0.95);
  });

  it("claims no extra capacity below the rated rate", () => {
    expect(rateFactor(2400, 20, 1.24, 10)).toBe(1);
  });
});

describe("5.4 cutoff and range", () => {
  it("cuts off a small battery before morning", () => {
    const result = night(flat({ system: { ...flatQuote, batteryCount: 1 } }));
    expect(result.reachesMorning).toBe(false);
  });

  it("orders the range early, likely, late", () => {
    const { cutoff } = night(flat({ system: { ...flatQuote, batteryCount: 1, batteryChemistry: null } }));
    expect(cutoff.early ?? Infinity).toBeLessThanOrEqual(cutoff.likely ?? Infinity);
    expect(cutoff.likely ?? Infinity).toBeLessThanOrEqual(cutoff.late ?? Infinity);
  });

  it("takes an unknown battery as tubular lead-acid early and likely, and LiFePO4 late", () => {
    // #given a quote that doesn't say what kind of battery it is
    const silent = { ...flatQuote, batteryChemistry: null };
    // #when each run picks its chemistry
    // #then the early and likely runs are lead-acid and the late run is lithium
    expect((["early", "likely", "late"] as const).map((s) => chemistryFor(silent, s))).toEqual(["tubular_lead_acid", "tubular_lead_acid", "lifepo4"]);
  });

  it("never gives a later cutoff for more load", () => {
    // #given the same flat with a fan added, one watt at a time
    let previous = Infinity;
    for (let extra = 0; extra <= 400; extra += 25) {
      const input = flat({ system: { ...flatQuote, batteryCount: 1 }, appliances: [...flat().appliances, appliance("extra", "other", extra)] });
      // #then the cutoff never moves later
      const cutoff = night(input).cutoff.likely ?? Infinity;
      expect(cutoff).toBeLessThanOrEqual(previous);
      previous = cutoff;
    }
  });

  it("marks the inverter as tripping when the running load is over its rating", () => {
    const result = night(flat({ appliances: [...flat().appliances, appliance("iron", "iron", 1800)] }));
    expect(result.trips).toBe(true);
  });

  it("lists what went off after the cutoff", () => {
    const result = night(flat({ system: { ...flatQuote, batteryCount: 1 } }));
    const dark = result.hours.filter((h) => h.afterCutoff);
    expect(dark.length).toBeGreaterThan(0);
    expect(dark.every((h) => h.switchedOff.includes("fridge"))).toBe(true);
  });
});

describe("5.4 surge", () => {
  it("adds the start multiplier for the largest motor to the steady load", () => {
    // #given a fridge and two fans on, compressor starting at 5x
    const input = flat({ system: { ...flatQuote, inverterSurgeWatts: 3000 } });
    const outage = findOutage(input.gridOff);
    if (!outage) throw new Error("no outage");
    // #when the surge is checked
    const fridge = checkSurge(input, outage).motors.find((m) => m.applianceId === "fridge");
    // #then the worst moment is 150 + 140 + 100 + 40 + 4 x 150
    expect(fridge?.demand.likely).toBe(150 + 140 + 100 + 40 + 4 * 150);
  });

  it("takes the surge limit as twice the steady rating when the quote is silent", () => {
    const outage = findOutage(LAGOS_NIGHT);
    if (!outage) throw new Error("no outage");
    expect(checkSurge(flat(), outage).worst?.limitWatts).toBeCloseTo(3200, 9);
  });

  it("fails a pump that can't start on its own", () => {
    const input = flat({ appliances: [appliance("pump", "pump", 750)], system: { ...flatQuote, inverterVA: 1000, inverterSurgeWatts: 2000 } });
    const outage = findOutage(input.gridOff);
    if (!outage) throw new Error("no outage");
    const check = checkSurge(input, outage);
    expect(check.worst?.starts).toBe(false);
    expect(check.worst?.failsAlone).toBe(true);
  });

  it("starts an inverter compressor gently", () => {
    const input = flat({ appliances: [appliance("fridge", "fridge", 150, { isInverterCompressor: true })] });
    const outage = findOutage(input.gridOff);
    if (!outage) throw new Error("no outage");
    expect(checkSurge(input, outage).worst?.aloneWatts).toBeCloseTo(225, 9);
  });
});

describe("switch-off plan", () => {
  const short = flat({ system: { ...flatQuote, batteryCount: 1 } });

  it("finds a plan that reaches morning", () => {
    const plan = planNight(short);
    if (plan.kind !== "plan") throw new Error(plan.kind);
    expect(night({ ...short, plan: plan.switchOffs }).reachesMorning).toBe(true);
  });

  it("never switches off a locked appliance", () => {
    const locked = { ...short, appliances: short.appliances.map((a) => (a.id === "fridge" ? { ...a, locked: true } : a)) };
    const plan = planNight(locked);
    if (plan.kind !== "plan") throw new Error(plan.kind);
    expect(plan.switchOffs.some((s) => s.applianceId === "fridge")).toBe(false);
  });

  it("says nothing is needed when the night already reaches morning", () => {
    expect(planNight(flat({ system: { ...flatQuote, batteryCount: 4 } })).kind).toBe("not-needed");
  });

  it("gives the shortfall when nothing can be switched off", () => {
    const locked = { ...short, appliances: short.appliances.map((a) => ({ ...a, locked: true })) };
    const plan = planNight(locked);
    if (plan.kind !== "cannot") throw new Error(plan.kind);
    expect(plan.extraUsableKWh).toBeGreaterThan(0);
  });
});

describe("the missing question", () => {
  const noChemistry = flat({ system: { ...flatQuote, batteryCount: 1, batteryChemistry: null } });

  it("asks about battery chemistry when the quote doesn't say", () => {
    const question = nextQuestion(noChemistry);
    if (question.kind !== "ask") throw new Error(question.kind);
    expect(question.question.unknown.kind).toBe("batteryChemistry");
    expect(question.question.spreadMinutes).toBeGreaterThanOrEqual(20);
  });

  it("stops asking once chemistry is answered", () => {
    const answered = { ...noChemistry, system: { ...noChemistry.system, batteryChemistry: "lifepo4" as const } };
    expect(nextQuestion(answered).kind).toBe("settled");
  });

  it("moves on after I don't know", () => {
    const question = nextQuestion(noChemistry, new Set([unknownKey({ kind: "batteryChemistry", options: [] })]));
    expect(question.kind).toBe("settled");
  });
});

describe("5.4 refill", () => {
  const sunny = Array.from({ length: 24 }, (_, h) => ({ poa: h >= 7 && h <= 17 ? 900 * Math.sin(((h - 6) / 12) * Math.PI) : 0, airTemperature: 30 }));

  it("derates the panels for cell temperature and losses", () => {
    // #given 1000 W/m² at 25°C air on a 49°C INOCT roof
    const cell = cellTemperature(25, 1000, 49);
    // #then the cell runs at 61.25°C and the panel loses 0.47% per degree above 25°C, then 14%
    expect(cell).toBeCloseTo(61.25, 9);
    expect(panelWatts(1000, { poa: 1000, airTemperature: 25 }, { temperatureCoefficient: -0.47, inoct: 49, losses: 0.14 })).toBeCloseTo(
      1000 * (1 - 0.0047 * 36.25) * 0.86,
      6,
    );
  });

  it("caps panel power at the charge controller", () => {
    const capped = refillDay({ system: { ...flatQuote, chargeControllerAmps: 10 }, health: 1, startCharge: 0, startHour: 6 }, sunny, "likely");
    expect(Math.max(...(capped?.hourlyWatts ?? []))).toBeCloseTo(10 * 24 * 0.8, 6);
  });

  it("refills a flat battery on a sunny day", () => {
    const run = refillDay({ system: flatQuote, health: 1, startCharge: 0.2, startHour: 6 }, sunny, "likely");
    expect(run?.fullAtMinute).not.toBeNull();
  });

  it("refills later when the panels do worse, for the same battery", () => {
    const input = { system: flatQuote, health: 1, startCharge: 0, startHour: 6, overrides: { depthOfDischarge: 0.5, temperatureFactor: 1, chargeEfficiency: 0.8 } };
    const early = refillDay(input, sunny, "early")?.fullAtMinute ?? Infinity;
    const late = refillDay(input, sunny, "late")?.fullAtMinute ?? Infinity;
    expect(early).toBeGreaterThan(late);
  });

  it("stores 80% of the charge on lead-acid and 95% on lithium", () => {
    // #given the same empty bank and charger, with the same depth of discharge
    const same = { depthOfDischarge: 0.5, temperatureFactor: 1 };
    const lead = chargerHours({ system: flatQuote, health: 1, startCharge: 0, startHour: 6 }, same);
    const lithium = chargerHours({ system: { ...flatQuote, batteryChemistry: "lifepo4" }, health: 1, startCharge: 0, startHour: 6 }, same);
    // #then lithium fills faster by 0.95 / 0.80
    expect((lead ?? 0) / (lithium ?? 1)).toBeCloseTo(0.95 / 0.8, 9);
  });

  it("has no refill without panels", () => {
    expect(arrayPeakWatts(system({}))).toBeNull();
  });

  it("times the grid charger", () => {
    // #given a 2.4 kWh usable bank empty, a 20 A charger at 24 V, 80% efficient
    const hoursToFull = chargerHours({ system: flatQuote, health: 1, startCharge: 0, startHour: 6 });
    expect(hoursToFull).toBeCloseTo((4800 * 0.5) / (20 * 24 * 0.8), 6);
  });
});
