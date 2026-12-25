import type { ApplianceType, Chemistry } from "./types";

export type SourceKind = "datasheet" | "report" | "judgement";

export interface Source {
  kind: SourceKind;
  title: string;
  url?: string;
  detail: string;
}

export type AssumptionUnit = "fraction" | "percent-per-degree" | "watts" | "times" | "exponent" | "degrees" | "celsius" | "hours";

export interface Assumption {
  id: string;
  low: number;
  likely: number;
  high: number;
  /** The end of the range that makes the battery run out sooner, or the inverter fail sooner. */
  earlyEnd: "low" | "high";
  unit: AssumptionUnit;
  /** Smallest change the plus and minus buttons on /how make. */
  step: number;
  source: Source;
}

const TROJAN_T105: Omit<Source, "detail"> = {
  kind: "datasheet",
  title: "Trojan T-105 data sheet, T-105.DS_020819",
  url: "https://assets.ctfassets.net/nh2mdhlonj7m/3RwDBLAA3SCrYnhfDrQnKl/01b3929a9ced420254efa6ced4fb9ab4/T105_Trojan_Data_Sheets.pdf",
};

const POWER_SONIC_LFP: Omit<Source, "detail"> = {
  kind: "datasheet",
  title: "Power-Sonic PSL-FP-IFR18650EC LiFePO4 data sheet",
  url: "https://cdn.power-sonic.com/documents/PSL-FP-IFR18650EC_Data_Sheet.pdf",
};

const PVWATTS_V5: Omit<Source, "detail"> = {
  kind: "report",
  title: "Dobos, PVWatts Version 5 Manual, NREL/TP-6A20-62641, 2014",
  url: "https://webarchive.library.unt.edu/web/20170124203116/http://www.nrel.gov/docs/fy14osti/62641.pdf",
};

function judgement(detail: string): Source {
  return { kind: "judgement", title: "Engineering judgement", detail };
}

export const APPLIANCE_POWER_FACTOR: Assumption = {
  id: "appliancePowerFactor",
  low: 0.6,
  likely: 0.8,
  high: 1.0,
  earlyEnd: "high",
  unit: "fraction",
  step: 0.05,
  source: judgement("Used only when a label prints volts and amps but no watts. Motors and cheap power supplies sit near 0.6, heaters at 1.0."),
};

export const COMPRESSOR_DUTY_CYCLE: Assumption = {
  id: "compressorDutyCycle",
  low: 0.3,
  likely: 0.4,
  high: 0.6,
  earlyEnd: "high",
  unit: "fraction",
  step: 0.05,
  source: judgement("Share of each hour a fridge or freezer compressor runs. Higher in a hot room or when the door opens often."),
};

export const AC_DUTY_CYCLE: Assumption = {
  id: "acDutyCycle",
  low: 0.5,
  likely: 0.7,
  high: 0.9,
  earlyEnd: "high",
  unit: "fraction",
  step: 0.05,
  source: judgement("Share of each hour an air conditioner compressor runs at night in Lagos."),
};

export const INVERTER_POWER_FACTOR: Assumption = {
  id: "inverterPowerFactor",
  low: 0.7,
  likely: 0.8,
  high: 1.0,
  earlyEnd: "low",
  unit: "fraction",
  step: 0.05,
  source: judgement("Turns a quote's VA rating into watts when the quote gives no watts. Most small inverters are rated at 0.8."),
};

export const INVERTER_EFFICIENCY: Assumption = {
  id: "inverterEfficiency",
  low: 0.85,
  likely: 0.9,
  high: 0.95,
  earlyEnd: "low",
  unit: "fraction",
  step: 0.01,
  source: judgement("Share of battery power that reaches the sockets. Lower at light loads, higher near the rating."),
};

export const IDLE_WATTS: Assumption = {
  id: "idleWatts",
  low: 10,
  likely: 25,
  high: 50,
  earlyEnd: "high",
  unit: "watts",
  step: 5,
  source: judgement("What the inverter draws from the battery to keep itself on, with nothing plugged in."),
};

export const ROOM_TEMPERATURE_FACTOR: Assumption = {
  id: "temperatureFactor",
  low: 0.95,
  likely: 1.0,
  high: 1.02,
  earlyEnd: "low",
  unit: "fraction",
  step: 0.01,
  source: {
    ...TROJAN_T105,
    detail: "Lead-acid capacity is rated at 27°C, close to a Lagos room at night. A cooler or poorly ventilated room moves it a few percent.",
  },
};

export const SURGE_LIMIT_FACTOR: Assumption = {
  id: "surgeLimitFactor",
  low: 1.5,
  likely: 2.0,
  high: 2.0,
  earlyEnd: "low",
  unit: "times",
  step: 0.1,
  source: judgement("When the quote gives no surge rating, the inverter is taken to give this many times its steady rating for a moment."),
};

export const RATED_HOUR: Record<Chemistry, number> = {
  tubular_lead_acid: 20,
  agm_gel: 20,
  lifepo4: 5,
};

export const RATED_HOUR_SOURCE: Source = {
  kind: "datasheet",
  title: "Trojan T-105 and Power-Sonic LiFePO4 data sheets",
  detail: "Lead-acid capacity is quoted at the 20-hour rate and LiFePO4 at 0.2C, the 5-hour rate.",
};

export const DEPTH_OF_DISCHARGE: Record<Chemistry, Assumption> = {
  tubular_lead_acid: {
    id: "depthOfDischarge",
    low: 0.4,
    likely: 0.5,
    high: 0.6,
    earlyEnd: "low",
    unit: "fraction",
    step: 0.05,
    source: judgement("How much of a lead-acid battery's charge is used before the inverter's low-battery cutoff. Deeper use shortens its life."),
  },
  agm_gel: {
    id: "depthOfDischarge",
    low: 0.4,
    likely: 0.5,
    high: 0.6,
    earlyEnd: "low",
    unit: "fraction",
    step: 0.05,
    source: judgement("Gel and AGM batteries are lead-acid and are cut off at about the same depth."),
  },
  lifepo4: {
    id: "depthOfDischarge",
    low: 0.8,
    likely: 0.85,
    high: 0.95,
    earlyEnd: "low",
    unit: "fraction",
    step: 0.05,
    source: judgement("How much of a LiFePO4 battery's charge its battery management system lets the inverter use."),
  },
};

const T105_PEUKERT_DETAIL =
  "Fitted to the data sheet: 447 min at 25 A and 115 min at 75 A give 1.24, the 10-hour and 20-hour ratings give 1.14. The upper end mirrors the lower.";

export const PEUKERT_EXPONENT: Record<Chemistry, Assumption> = {
  tubular_lead_acid: {
    id: "peukertExponent",
    low: 1.14,
    likely: 1.24,
    high: 1.34,
    earlyEnd: "high",
    unit: "exponent",
    step: 0.01,
    source: { ...TROJAN_T105, detail: T105_PEUKERT_DETAIL },
  },
  agm_gel: {
    id: "peukertExponent",
    low: 1.14,
    likely: 1.24,
    high: 1.34,
    earlyEnd: "high",
    unit: "exponent",
    step: 0.01,
    source: { ...TROJAN_T105, detail: `${T105_PEUKERT_DETAIL} Gel and AGM are taken as the same, which is engineering judgement.` },
  },
  lifepo4: {
    id: "peukertExponent",
    low: 1.01,
    likely: 1.02,
    high: 1.04,
    earlyEnd: "high",
    unit: "exponent",
    step: 0.01,
    source: {
      ...POWER_SONIC_LFP,
      detail: "Fitted to the data sheet: 1500 mAh at 0.2C and 1450 mAh at 1C give 1.02, and 1400 mAh at 3C gives 1.03.",
    },
  },
};

export const CHARGE_EFFICIENCY: Record<Chemistry, Assumption> = {
  tubular_lead_acid: {
    id: "chargeEfficiency",
    low: 0.75,
    likely: 0.8,
    high: 0.85,
    earlyEnd: "low",
    unit: "fraction",
    step: 0.01,
    source: judgement("Share of charging energy a lead-acid battery stores."),
  },
  agm_gel: {
    id: "chargeEfficiency",
    low: 0.75,
    likely: 0.8,
    high: 0.85,
    earlyEnd: "low",
    unit: "fraction",
    step: 0.01,
    source: judgement("Share of charging energy a gel or AGM battery stores."),
  },
  lifepo4: {
    id: "chargeEfficiency",
    low: 0.92,
    likely: 0.95,
    high: 0.98,
    earlyEnd: "low",
    unit: "fraction",
    step: 0.01,
    source: judgement("Share of charging energy a LiFePO4 battery stores."),
  },
};

/** Most quotes in Lagos sell tubular lead-acid, so it is the likely case when the quote is silent. */
export const LIKELY_CHEMISTRY_WHEN_UNKNOWN: Chemistry = "tubular_lead_acid";

const COMPRESSOR_START_MULTIPLIER: Assumption = {
  id: "compressorStartMultiplier",
  low: 3,
  likely: 5,
  high: 7,
  earlyEnd: "high",
  unit: "times",
  step: 0.5,
  source: judgement("A compressor motor pulls several times its running watts for a moment as it starts."),
};

export const START_MULTIPLIER: Partial<Record<ApplianceType, Assumption>> = {
  fridge: COMPRESSOR_START_MULTIPLIER,
  freezer: COMPRESSOR_START_MULTIPLIER,
  ac: COMPRESSOR_START_MULTIPLIER,
  pump: {
    id: "pumpStartMultiplier",
    low: 3,
    likely: 4,
    high: 6,
    earlyEnd: "high",
    unit: "times",
    step: 0.5,
    source: judgement("A water pump motor pulls several times its running watts as it starts."),
  },
  washing_machine: {
    id: "washerStartMultiplier",
    low: 2,
    likely: 3,
    high: 4,
    earlyEnd: "high",
    unit: "times",
    step: 0.5,
    source: judgement("A washing machine motor pulls a few times its running watts as it starts."),
  },
};

export const INVERTER_COMPRESSOR_START_MULTIPLIER: Assumption = {
  id: "inverterCompressorStartMultiplier",
  low: 1.2,
  likely: 1.5,
  high: 2,
  earlyEnd: "high",
  unit: "times",
  step: 0.1,
  source: judgement("An inverter compressor ramps up its speed, so it starts with little extra draw."),
};

export const PANEL_TILT: Assumption = {
  id: "panelTilt",
  low: 5,
  likely: 10,
  high: 20,
  earlyEnd: "high",
  unit: "degrees",
  step: 5,
  source: judgement("Near the equator panels are laid almost flat. 10 degrees lets rain wash them."),
};

export const PANEL_AZIMUTH_OFFSET: Assumption = {
  id: "panelAzimuthOffset",
  low: -45,
  likely: 0,
  high: 45,
  earlyEnd: "high",
  unit: "degrees",
  step: 15,
  source: judgement("How far the panels turn from facing the equator. Negative is east, positive is west."),
};

export const ALBEDO: Assumption = {
  id: "albedo",
  low: 0.2,
  likely: 0.2,
  high: 0.2,
  earlyEnd: "low",
  unit: "fraction",
  step: 0.05,
  source: { ...PVWATTS_V5, detail: "Ground reflectance fixed at 0.2, as PVWatts does." },
};

export const PANEL_TEMPERATURE_COEFFICIENT: Assumption = {
  id: "panelTemperatureCoefficient",
  low: -0.5,
  likely: -0.47,
  high: -0.35,
  earlyEnd: "low",
  unit: "percent-per-degree",
  step: 0.01,
  source: {
    ...PVWATTS_V5,
    detail: "Table 3: -0.47 %/°C for standard modules, -0.35 for premium. PVWatts V1 used -0.5.",
  },
};

export const PANEL_INOCT: Assumption = {
  id: "panelInoct",
  low: 45,
  likely: 49,
  high: 49,
  earlyEnd: "high",
  unit: "celsius",
  step: 1,
  source: {
    ...PVWATTS_V5,
    detail: "Installed cell temperature at 800 W/m² and 20°C air: 49°C on a roof, 45°C on an open rack. Used in a steady-state model, simpler than PVWatts' Fuentes model.",
  },
};

export const SYSTEM_LOSSES: Assumption = {
  id: "systemLosses",
  low: 0.1,
  likely: 0.14,
  high: 0.2,
  earlyEnd: "high",
  unit: "fraction",
  step: 0.01,
  source: {
    ...PVWATTS_V5,
    detail: "Table 6: soiling, shading, mismatch, wiring, connections, light-induced degradation, nameplate and availability give 14%. The ends are engineering judgement for dusty roofs.",
  },
};

export const TRANSPOSITION_SOURCE: Source = judgement(
  "Sunlight on the tilted panel is beam plus isotropic sky diffuse plus ground reflection. PVWatts uses the Perez sky model, which adds circumsolar light, so this reads slightly low on clear mornings.",
);

export const SUN_POSITION_SOURCE: Source = {
  kind: "report",
  title: "NOAA Global Monitoring Laboratory, Solar Calculation Details, after Meeus, Astronomical Algorithms",
  url: "https://gml.noaa.gov/grad/solcalc/calcdetails.html",
  detail:
    "Checked against the worked example in Table A5.1 of Reda and Andreas, Solar Position Algorithm for Solar Radiation Applications, NREL/TP-560-34302, revised 2008.",
};

export const SUN_DATA_SOURCE: Source = {
  kind: "report",
  title: "NASA Langley Research Center POWER Project, Hourly API",
  url: "https://power.larc.nasa.gov/docs/services/api/temporal/hourly/",
  detail: "Hourly beam, diffuse and global irradiance and air temperature, 2001 to near real time. Each hour is stamped at its start.",
};

/** Every assumption id that /how can show, in display order. */
export const HOW_ORDER = [
  "appliancePowerFactor",
  "compressorDutyCycle",
  "acDutyCycle",
  "inverterPowerFactor",
  "inverterEfficiency",
  "idleWatts",
  "depthOfDischarge",
  "peukertExponent",
  "temperatureFactor",
  "compressorStartMultiplier",
  "pumpStartMultiplier",
  "surgeLimitFactor",
  "chargeEfficiency",
  "panelTilt",
  "panelAzimuthOffset",
  "panelTemperatureCoefficient",
  "panelInoct",
  "systemLosses",
] as const;
export type HowAssumptionId = (typeof HOW_ORDER)[number];

export function chemistryAssumptions(chemistry: Chemistry): readonly Assumption[] {
  return [DEPTH_OF_DISCHARGE[chemistry], PEUKERT_EXPONENT[chemistry], CHARGE_EFFICIENCY[chemistry]];
}

export function assumptionById(id: string, chemistry: Chemistry): Assumption | undefined {
  const fixed = [
    APPLIANCE_POWER_FACTOR,
    COMPRESSOR_DUTY_CYCLE,
    AC_DUTY_CYCLE,
    INVERTER_POWER_FACTOR,
    INVERTER_EFFICIENCY,
    IDLE_WATTS,
    ROOM_TEMPERATURE_FACTOR,
    SURGE_LIMIT_FACTOR,
    INVERTER_COMPRESSOR_START_MULTIPLIER,
    PANEL_TILT,
    PANEL_AZIMUTH_OFFSET,
    ALBEDO,
    PANEL_TEMPERATURE_COEFFICIENT,
    PANEL_INOCT,
    SYSTEM_LOSSES,
    COMPRESSOR_START_MULTIPLIER,
    ...Object.values(START_MULTIPLIER).filter((a): a is Assumption => a !== undefined),
    ...chemistryAssumptions(chemistry),
  ];
  return fixed.find((a) => a.id === id);
}

/** The value of an assumption in a scenario, or the person's own value from /how. */
export function valueFor(assumption: Assumption, scenario: "early" | "likely" | "late", override?: number): number {
  if (override !== undefined) return override;
  if (scenario === "likely") return assumption.likely;
  const early = assumption.earlyEnd === "low" ? assumption.low : assumption.high;
  const late = assumption.earlyEnd === "low" ? assumption.high : assumption.low;
  return scenario === "early" ? early : late;
}
