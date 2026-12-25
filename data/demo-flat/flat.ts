import type { Audit, AuditAppliance, AuditQuote, FieldReview, LabelField, QuoteField } from "@/lib/audit";
import { defaultRuns } from "@/lib/audit";
import data from "@/data/sun/lagos.json";
import type { SunData } from "@/lib/nasa-power";
import type { LabelRead, QuoteRead, Read } from "@/lib/schemas";
import type { ApplianceType, Chemistry } from "@/engine/types";

/**
 * A sample flat set up by hand to build the screens against. It is replaced by the real flat, with its
 * redacted photos and quotes, once the owner supplies them. While `sample` is true the site says so.
 */
export const DEMO_IS_SAMPLE = true;

function labelNumber(photoId: string, value: number, printed: string): Read<number> {
  return { value, source: { kind: "image", photoId, box: null, printed }, confidence: "clear" };
}

interface LabelSpec {
  id: string;
  type: ApplianceType;
  name: string;
  quantity?: number;
  runs?: boolean[];
  locked?: boolean;
  watts?: [number, string];
  volts?: [number, string];
  amps?: [number, string];
  hertz?: [number, string];
}

function applianceFrom(spec: LabelSpec): AuditAppliance {
  const photoId = `demo-${spec.id}`;
  const pick = (f?: [number, string]) => (f ? labelNumber(photoId, f[0], f[1]) : null);
  const read: LabelRead = {
    applianceType: spec.type,
    name: spec.name,
    watts: pick(spec.watts),
    volts: pick(spec.volts),
    amps: pick(spec.amps),
    hertz: pick(spec.hertz),
    powerFactor: null,
    isInverterCompressor: null,
  };
  const review: Partial<Record<LabelField, FieldReview>> = {};
  for (const field of ["watts", "volts", "amps", "hertz"] as const) {
    const value = read[field];
    if (value) review[field] = { status: "confirmed", value: value.value };
  }
  return {
    id: spec.id,
    photoId: null,
    status: "read",
    read,
    type: spec.type,
    name: spec.name,
    quantity: spec.quantity ?? 1,
    typedWatts: null,
    review,
    runs: spec.runs ?? defaultRuns(spec.type),
    locked: spec.locked ?? false,
  };
}

const between = (from: number, to: number): boolean[] =>
  Array.from({ length: 24 }, (_, h) => (from <= to ? h >= from && h < to : h >= from || h < to));

const appliances: AuditAppliance[] = [
  applianceFrom({ id: "fridge", type: "fridge", name: "Fridge", volts: [220, "220-240V~"], amps: [0.9, "0.9A"], hertz: [50, "50Hz"], locked: true }),
  applianceFrom({ id: "freezer", type: "freezer", name: "Chest freezer", watts: [140, "140W"], volts: [220, "220-240V"], hertz: [50, "50Hz"] }),
  applianceFrom({ id: "fan-1", type: "fan", name: "Standing fan", watts: [60, "60W"], volts: [220, "220V"], runs: between(21, 6) }),
  applianceFrom({ id: "fan-2", type: "fan", name: "Second fan", watts: [55, "55W"], volts: [220, "220V"], runs: between(22, 6) }),
  applianceFrom({ id: "tv", type: "tv", name: "TV", watts: [85, "85W"], volts: [100, "100-240V"], runs: between(20, 24) }),
  applianceFrom({ id: "lights", type: "light", name: "LED bulbs", quantity: 4, watts: [9, "9W"], runs: between(19, 24) }),
  applianceFrom({ id: "pump", type: "pump", name: "Water pump", watts: [750, "0.75kW"], volts: [220, "220V"], hertz: [50, "50Hz"], runs: between(5, 6) }),
];

interface QuoteSpec {
  id: string;
  text: string;
  fields: Partial<Record<Exclude<QuoteField, "batteryChemistry">, [number, string, number?]>>;
  chemistry?: [Chemistry, string];
}

function span(text: string, printed: string): { start: number; end: number } {
  const start = text.indexOf(printed);
  if (start < 0) throw new Error(`demo quote is missing "${printed}"`);
  return { start, end: start + printed.length };
}

function quoteFrom(spec: QuoteSpec): AuditQuote {
  const textRead = (value: number, printed: string): Read<number> => ({
    value,
    source: { kind: "text", ...span(spec.text, printed), printed },
    confidence: "clear",
  });
  const field = (name: Exclude<QuoteField, "batteryChemistry">): Read<number> => {
    const f = spec.fields[name];
    return f ? textRead(f[0] * (f[2] ?? 1), f[1]) : null;
  };
  const read: QuoteRead = {
    inverterVA: field("inverterVA"),
    inverterWatts: field("inverterWatts"),
    inverterSurgeWatts: field("inverterSurgeWatts"),
    batteryCount: field("batteryCount"),
    batteryVolts: field("batteryVolts"),
    batteryAh: field("batteryAh"),
    batteryKWh: field("batteryKWh"),
    batteryChemistry: spec.chemistry
      ? { value: spec.chemistry[0], source: { kind: "text", ...span(spec.text, spec.chemistry[1]), printed: spec.chemistry[1] }, confidence: "clear" }
      : null,
    panelCount: field("panelCount"),
    panelWatts: field("panelWatts"),
    chargeControllerAmps: field("chargeControllerAmps"),
    chargerAmps: field("chargerAmps"),
    totalPriceNaira: field("totalPriceNaira"),
  };
  const review: Partial<Record<QuoteField, FieldReview>> = {};
  for (const [name, value] of Object.entries(read) as [QuoteField, Read<number | Chemistry>][]) {
    if (value) review[name] = { status: "confirmed", value: value.value };
  }
  return { id: spec.id, origin: { kind: "text", text: spec.text }, status: "read", read, review, manual: {}, answers: {} };
}

const QUOTE_A = `Good evening sir. As discussed:
3.5KVA 24V pure sine wave inverter
2 x 12V 200AH battery
4 x 450W mono panels
60A MPPT charge controller
Installation, cables and breakers included
Total: N2,450,000`;

const QUOTE_B = `Hello. Option for your house
5KVA hybrid inverter 48V
1 unit 48V 100Ah lithium battery (LiFePO4)
6 x 550W panels
Total cost N4,100,000`;

const QUOTE_C = `2.5KVA inverter
2 batteries 12V 150AH tubular
3 x 400W panels, 40A controller
Price N1,600,000`;

const quotes: AuditQuote[] = [
  quoteFrom({
    id: "quote-a",
    text: QUOTE_A,
    fields: {
      inverterVA: [3.5, "3.5KVA", 1000],
      batteryCount: [2, "2 x 12V 200AH"],
      batteryVolts: [12, "12V 200AH"],
      batteryAh: [200, "200AH"],
      panelCount: [4, "4 x 450W"],
      panelWatts: [450, "450W"],
      chargeControllerAmps: [60, "60A MPPT"],
      totalPriceNaira: [2450000, "N2,450,000"],
    },
  }),
  quoteFrom({
    id: "quote-b",
    text: QUOTE_B,
    fields: {
      inverterVA: [5, "5KVA", 1000],
      batteryCount: [1, "1 unit"],
      batteryVolts: [48, "48V 100Ah"],
      batteryAh: [100, "100Ah"],
      panelCount: [6, "6 x 550W"],
      panelWatts: [550, "550W"],
      totalPriceNaira: [4100000, "N4,100,000"],
    },
    chemistry: ["lifepo4", "lithium battery (LiFePO4)"],
  }),
  quoteFrom({
    id: "quote-c",
    text: QUOTE_C,
    fields: {
      inverterVA: [2.5, "2.5KVA", 1000],
      batteryCount: [2, "2 batteries"],
      batteryVolts: [12, "12V 150AH"],
      batteryAh: [150, "150AH"],
      panelCount: [3, "3 x 400W"],
      panelWatts: [400, "400W"],
      chargeControllerAmps: [40, "40A controller"],
      totalPriceNaira: [1600000, "N1,600,000"],
    },
    chemistry: ["tubular_lead_acid", "tubular"],
  }),
];

export const DEMO_SUN: SunData = data;

export const DEMO_AUDIT: Audit = {
  version: 1,
  appliances,
  quotes,
  activeQuoteId: "quote-a",
  gridOff: between(22, 6),
  place: { name: "Lagos", latitude: 6.5244, longitude: 3.3792, utcOffsetMinutes: 60 },
  sun: DEMO_SUN,
  health: 1,
  overrides: {},
  dontKnow: [],
  plan: null,
};
