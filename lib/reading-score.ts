import { z } from "zod";
import { LABEL_NUMBER_FIELDS, QUOTE_NUMBER_FIELDS, chemistrySchema, type LabelRead, type QuoteRead, type Source } from "./schemas";

/** What a label really prints, written by hand before the model reads the photo. null means not printed. */
export const labelTruthSchema = z.object({
  watts: z.number().nullable(),
  volts: z.number().nullable(),
  amps: z.number().nullable(),
  hertz: z.number().nullable(),
  powerFactor: z.number().nullable(),
  isInverterCompressor: z.boolean().nullable(),
});
export type LabelTruth = z.infer<typeof labelTruthSchema>;

/** What a quote or listing really prints, written by hand before the model reads it. */
export const quoteTruthSchema = z.object({
  inverterVA: z.number().nullable(),
  inverterWatts: z.number().nullable(),
  inverterSurgeWatts: z.number().nullable(),
  batteryCount: z.number().nullable(),
  batteryVolts: z.number().nullable(),
  batteryAh: z.number().nullable(),
  batteryKWh: z.number().nullable(),
  batteryChemistry: chemistrySchema.nullable(),
  panelCount: z.number().nullable(),
  panelWatts: z.number().nullable(),
  chargeControllerAmps: z.number().nullable(),
  chargerAmps: z.number().nullable(),
  totalPriceNaira: z.number().nullable(),
});
export type QuoteTruth = z.infer<typeof quoteTruthSchema>;

export const LABEL_SCORED_FIELDS = [...LABEL_NUMBER_FIELDS, "isInverterCompressor"] as const;
export const QUOTE_SCORED_FIELDS = [...QUOTE_NUMBER_FIELDS, "batteryChemistry"] as const;

type Scored = number | boolean | string;
type ScoredRead = { value: Scored; source: Source } | null;

export interface Miss {
  item: string;
  field: string;
  /** What the source prints, or "not printed" for an invented value. */
  printed: string;
  read: string | null;
  source: Source | null;
}

export interface Score {
  printed: number;
  exact: number;
  invented: number;
  misses: Miss[];
}

function same(a: Scored, b: Scored): boolean {
  return typeof a === "number" && typeof b === "number" ? Math.abs(a - b) < 1e-9 : a === b;
}

function scoreFields(item: string, fields: readonly string[], truth: Readonly<Record<string, Scored | null>>, read: Readonly<Record<string, ScoredRead>> | null): Score {
  const score: Score = { printed: 0, exact: 0, invented: 0, misses: [] };
  for (const field of fields) {
    const expected = truth[field] ?? null;
    const got = read?.[field] ?? null;
    if (expected === null) {
      if (got !== null) {
        score.invented++;
        score.misses.push({ item, field, printed: "not printed", read: String(got.value), source: got.source });
      }
      continue;
    }
    score.printed++;
    if (got !== null && same(got.value, expected)) score.exact++;
    else score.misses.push({ item, field, printed: String(expected), read: got ? String(got.value) : null, source: got?.source ?? null });
  }
  return score;
}

/** Compares one label read with its truth, field by field. A read that failed outright misses every printed field. */
export function scoreLabel(photo: string, truth: LabelTruth, read: LabelRead | null): Score {
  const fields = read ? Object.fromEntries(LABEL_SCORED_FIELDS.map((f) => [f, read[f]])) : null;
  return scoreFields(photo, LABEL_SCORED_FIELDS, truth, fields);
}

export function scoreQuote(file: string, truth: QuoteTruth, read: QuoteRead | null): Score {
  const fields = read ? Object.fromEntries(QUOTE_SCORED_FIELDS.map((f) => [f, read[f]])) : null;
  return scoreFields(file, QUOTE_SCORED_FIELDS, truth, fields);
}

export interface Total extends Score {
  /** Items read with no miss at all. */
  perfect: number;
}

export function addScores(scores: readonly Score[]): Total {
  const total: Total = { printed: 0, exact: 0, invented: 0, misses: [], perfect: 0 };
  for (const s of scores) {
    total.printed += s.printed;
    total.exact += s.exact;
    total.invented += s.invented;
    total.misses.push(...s.misses);
    if (s.misses.length === 0) total.perfect++;
  }
  return total;
}

export function median(values: readonly number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? (sorted[mid] ?? null) : ((sorted[mid - 1] ?? 0) + (sorted[mid] ?? 0)) / 2;
}
