import type { SunData } from "./nasa-power";
import { LABEL_NUMBER_FIELDS, QUOTE_NUMBER_FIELDS, type LabelRead, type QuoteRead } from "./schemas";
import type { Appliance, ApplianceType, Chemistry, NightInput, SwitchOff, SystemQuote } from "@/engine/types";
import type { ReadError } from "./read-errors";

export type ReviewValue = number | boolean | Chemistry;
export interface FieldReview {
  status: "confirmed" | "corrected";
  value: ReviewValue;
}

export type LabelField = (typeof LABEL_NUMBER_FIELDS)[number] | "isInverterCompressor";
export type QuoteField = (typeof QUOTE_NUMBER_FIELDS)[number] | "batteryChemistry";

export type ReadStatus = "reading" | "read" | "no-label" | "unreadable" | "offline" | "manual";
/** Every way a read can fail, as the person sees it: the server's reasons plus the two that happen on the phone. */
export type ReadFailure = ReadError | "offline" | "storage-failed";

export interface AuditAppliance {
  id: string;
  photoId: string | null;
  status: ReadStatus;
  error?: ReadFailure | null;
  read: LabelRead | null;
  type: ApplianceType;
  name: string;
  quantity: number;
  /** Watts typed by the person for an appliance added by hand or a label that couldn't be read. */
  typedWatts: number | null;
  review: Partial<Record<LabelField, FieldReview>>;
  runs: boolean[];
  locked: boolean;
}

export type QuoteOrigin =
  | { kind: "image"; photoId: string }
  | { kind: "pdf"; name: string; pages: number | null; /** The PDF kept on this device for its crops. */ fileId?: string }
  | { kind: "text"; text: string }
  | { kind: "manual" };

export interface AuditQuote {
  id: string;
  origin: QuoteOrigin;
  status: "reading" | "read" | "not-a-quote" | "unreadable" | "offline" | "manual";
  error?: ReadFailure | null;
  read: QuoteRead | null;
  review: Partial<Record<QuoteField, FieldReview>>;
  manual: Partial<SystemQuote>;
  /** Answers to the missing question for this quote. */
  answers: { batteryChemistry?: Chemistry };
}

export interface Place {
  name: string;
  latitude: number;
  longitude: number;
  utcOffsetMinutes: number;
}

export interface Audit {
  version: 1;
  appliances: AuditAppliance[];
  quotes: AuditQuote[];
  activeQuoteId: string | null;
  gridOff: boolean[];
  place: Place | null;
  sun: SunData | null;
  health: number;
  overrides: Record<string, number>;
  /** Unknowns the person answered "I don't know" to, by key. */
  dontKnow: string[];
  plan: SwitchOff[] | null;
}

export const MAX_QUOTES = 3;

export function defaultGridOff(): boolean[] {
  return Array.from({ length: 24 }, (_, h) => h >= 22 || h < 6);
}

/** Hours each kind of appliance usually runs in a Lagos home, local time. */
export function defaultRuns(type: ApplianceType): boolean[] {
  const between = (from: number, to: number) =>
    Array.from({ length: 24 }, (_, h) => (from <= to ? h >= from && h < to : h >= from || h < to));
  switch (type) {
    case "fridge":
    case "freezer":
      return between(0, 24);
    case "fan":
    case "ac":
      return between(20, 7);
    case "light":
      return between(18, 24);
    case "tv":
      return between(18, 24);
    case "pump":
      return between(6, 7);
    case "iron":
    case "microwave":
    case "washing_machine":
      return between(7, 8);
    case "laptop":
    case "charger":
      return between(19, 23);
    case "other":
      return between(18, 24);
  }
}

export function emptyAudit(): Audit {
  return {
    version: 1,
    appliances: [],
    quotes: [],
    activeQuoteId: null,
    gridOff: defaultGridOff(),
    place: null,
    sun: null,
    health: 1,
    overrides: {},
    dontKnow: [],
    plan: null,
  };
}

function reviewed<T extends ReviewValue>(review: FieldReview | undefined, isType: (v: ReviewValue) => v is T): T | null {
  if (!review) return null;
  return isType(review.value) ? review.value : null;
}
const isNumber = (v: ReviewValue): v is number => typeof v === "number";
const isBoolean = (v: ReviewValue): v is boolean => typeof v === "boolean";
const isChemistry = (v: ReviewValue): v is Chemistry => v === "tubular_lead_acid" || v === "agm_gel" || v === "lifepo4";

/** The engine sees only what the person confirmed, corrected or typed. */
export function toEngineAppliance(a: AuditAppliance): Appliance {
  const watts = a.typedWatts ?? reviewed(a.review.watts, isNumber);
  return {
    id: a.id,
    name: a.name,
    type: a.type,
    quantity: a.quantity,
    watts,
    volts: watts === null ? reviewed(a.review.volts, isNumber) : null,
    amps: watts === null ? reviewed(a.review.amps, isNumber) : null,
    powerFactor: reviewed(a.review.powerFactor, isNumber),
    isInverterCompressor: reviewed(a.review.isInverterCompressor, isBoolean),
    runs: a.runs,
    locked: a.locked,
  };
}

export function toSystemQuote(q: AuditQuote): SystemQuote {
  const number = (field: (typeof QUOTE_NUMBER_FIELDS)[number]): number | null =>
    reviewed(q.review[field], isNumber) ?? (q.manual[field] ?? null);
  return {
    inverterVA: number("inverterVA"),
    inverterWatts: number("inverterWatts"),
    inverterSurgeWatts: number("inverterSurgeWatts"),
    batteryCount: number("batteryCount"),
    batteryVolts: number("batteryVolts"),
    batteryAh: number("batteryAh"),
    batteryKWh: number("batteryKWh"),
    batteryChemistry: reviewed(q.review.batteryChemistry, isChemistry) ?? q.manual.batteryChemistry ?? q.answers.batteryChemistry ?? null,
    panelCount: number("panelCount"),
    panelWatts: number("panelWatts"),
    chargeControllerAmps: number("chargeControllerAmps"),
    chargerAmps: number("chargerAmps"),
    totalPriceNaira: number("totalPriceNaira"),
  };
}

export function activeQuote(audit: Audit): AuditQuote | null {
  return audit.quotes.find((q) => q.id === audit.activeQuoteId) ?? audit.quotes[0] ?? null;
}

export function nightInput(audit: Audit, quote: AuditQuote, withPlan: boolean): NightInput {
  return {
    appliances: audit.appliances.filter((a) => a.status !== "reading").map(toEngineAppliance),
    system: toSystemQuote(quote),
    gridOff: audit.gridOff,
    health: audit.health,
    overrides: audit.overrides,
    ...(withPlan && audit.plan ? { plan: audit.plan } : {}),
  };
}

export interface ReviewRow {
  owner: { kind: "appliance"; id: string } | { kind: "quote"; id: string };
  field: LabelField | QuoteField;
}

/** Every number the model read that the person still has to confirm or correct. */
export function reviewRows(audit: Audit): { rows: ReviewRow[]; pending: number } {
  const rows: ReviewRow[] = [];
  let pending = 0;
  for (const a of audit.appliances) {
    if (!a.read) continue;
    for (const field of [...LABEL_NUMBER_FIELDS, "isInverterCompressor"] as const) {
      if (a.read[field] === null) continue;
      rows.push({ owner: { kind: "appliance", id: a.id }, field });
      if (!a.review[field]) pending++;
    }
  }
  for (const q of audit.quotes) {
    if (!q.read) continue;
    for (const field of [...QUOTE_NUMBER_FIELDS, "batteryChemistry"] as const) {
      if (q.read[field] === null) continue;
      rows.push({ owner: { kind: "quote", id: q.id }, field });
      if (!q.review[field]) pending++;
    }
  }
  return { rows, pending };
}

export function newId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}
