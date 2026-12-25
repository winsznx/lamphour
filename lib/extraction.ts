import { z } from "zod";
import { APPLIANCE_TYPES, CHEMISTRIES, type Chemistry } from "@/engine/types";
import {
  LABEL_NUMBER_FIELDS,
  QUOTE_NUMBER_FIELDS,
  type Box,
  type LabelRead,
  type QuoteRead,
  type Read,
  type Source,
} from "./schemas";

const confidence = z.enum(["clear", "unsure"]).describe('"unsure" when the characters are hard to read');

const modelBox = z
  .object({ left: z.number(), top: z.number(), right: z.number(), bottom: z.number() })
  .nullable()
  .describe("Box around the printed characters, in pixels of the image, origin top left. null for pasted text.");

const multiplier = z
  .enum(["one", "thousand", "million", "thousandth"])
  .describe('Turns the printed number into the field\'s unit, for example "thousand" for 3.5 kVA as VA, "thousandth" for 5120 Wh as kWh.');

const printed = z.string().describe("The characters exactly as printed, including the number and its unit.");
const page = z.number().int().nullable().describe("Page number for a PDF, starting at 1. null otherwise.");

const modelNumber = z
  .object({ value: z.number().describe("The number exactly as printed, before any unit change."), multiplier, printed, box: modelBox, page, confidence })
  .nullable();

const modelBoolean = z.object({ value: z.boolean(), printed, box: modelBox, page, confidence }).nullable();
const modelChemistry = z.object({ value: z.enum(CHEMISTRIES), printed, box: modelBox, page, confidence }).nullable();

export type ModelBox = z.infer<typeof modelBox>;
/** One field as the model returned it: a number, the inverter-compressor flag or a battery chemistry. */
export type ModelField = NonNullable<z.infer<typeof modelNumber>> | NonNullable<z.infer<typeof modelBoolean>> | NonNullable<z.infer<typeof modelChemistry>>;

export const labelModelSchema = z.object({
  isRatingLabel: z.boolean(),
  applianceType: z.enum(APPLIANCE_TYPES),
  name: z.string().describe('A short plain name, for example "Fridge" or "Standing fan".'),
  watts: modelNumber,
  volts: modelNumber,
  amps: modelNumber,
  hertz: modelNumber,
  powerFactor: modelNumber,
  isInverterCompressor: modelBoolean,
});
export type LabelModelOutput = z.infer<typeof labelModelSchema>;

export const quoteModelSchema = z.object({
  isQuote: z.boolean(),
  inverterVA: modelNumber,
  inverterWatts: modelNumber,
  inverterSurgeWatts: modelNumber,
  batteryCount: modelNumber,
  batteryVolts: modelNumber,
  batteryAh: modelNumber,
  batteryKWh: modelNumber,
  batteryChemistry: modelChemistry,
  panelCount: modelNumber,
  panelWatts: modelNumber,
  chargeControllerAmps: modelNumber,
  chargerAmps: modelNumber,
  totalPriceNaira: modelNumber,
});
export type QuoteModelOutput = z.infer<typeof quoteModelSchema>;

export const LABEL_SYSTEM_PROMPT = `You read the rating labels on household appliances from photos taken in Lagos homes.

Read only what is printed on the label. For every field you return, give:
- value: the number exactly as printed, before any unit change
- multiplier: what turns that number into the field's unit (watts, volts, amps, hertz)
- printed: the characters exactly as they appear, with the number and its unit, for example "1.2A" or "220-240V~"
- box: a tight box around those characters in pixels of this image
- confidence: "unsure" if the characters are worn, blurred, curved away or partly hidden

When a field is not printed, return null. Never work a value out from other values: do not compute watts from volts and amps, and do not assume 50 Hz or 230 V. When a range is printed, such as 220-240V, the value is the first number of the range.

watts is the rated or input power printed in W or kW. When several powers are printed, such as cooling and defrost, take the rated input power. powerFactor is only a printed power factor or "cos φ". isInverterCompressor is true only if the label says inverter, and false only if it says non-inverter or fixed speed.

applianceType and name come from the label text, or from the appliance in the photo when the label doesn't say. If the photo shows no rating label, set isRatingLabel to false and every field to null.`;

export const QUOTE_SYSTEM_PROMPT = `You read quotes for home backup power systems in Nigeria: an inverter, batteries, and sometimes solar panels and a charge controller. Quotes arrive as photos, screenshots, PDFs or pasted WhatsApp messages.

Read only what is printed. For every field you return, give:
- value: the number exactly as printed, before any unit change
- multiplier: what turns that number into the field's unit, for example "thousand" for "3.5KVA" as VA, "million" for "N2.45m" as naira, "thousandth" for "5120Wh" as kWh
- printed: the characters exactly as they appear, with the number and its unit
- box: a tight box around those characters in pixels of the image, or null for pasted text and PDFs
- page: the PDF page number, or null
- confidence: "unsure" if the characters are hard to read

Fields and their units: inverterVA (VA), inverterWatts (steady watts), inverterSurgeWatts (peak or surge watts), batteryCount (how many batteries), batteryVolts (volts of one battery), batteryAh (amp hours of one battery), batteryKWh (stored energy of the whole bank, kWh, only if printed), batteryChemistry (tubular_lead_acid for tubular, flooded or lead-acid; agm_gel for gel or AGM; lifepo4 for lithium, LiFePO4 or LFP), panelCount, panelWatts (watts of one panel), chargeControllerAmps, chargerAmps (the inverter's grid charger), totalPriceNaira (the total to pay, in naira).

When a field is not printed, return null. Never work a value out from other values and never guess a typical value. Read the total price, not a line item. If this is not a quote for an inverter and batteries, set isQuote to false and every field to null.`;

const MULTIPLIER: Record<z.infer<typeof multiplier>, number> = { one: 1, thousand: 1000, million: 1_000_000, thousandth: 0.001 };

/** Numbers printed in the text, read with commas as thousands separators and, separately, as decimal points. */
export function printedNumbers(text: string): number[] {
  const out = new Set<number>();
  for (const match of text.matchAll(/\d[\d,.\s]*\d|\d/g)) {
    const token = match[0].replace(/\s+/g, "");
    const thousands = Number(token.replace(/,(?=\d{3}(\D|$))/g, ""));
    const decimalComma = Number(token.replace(/\./g, "").replace(",", "."));
    for (const n of [thousands, decimalComma, Number(token)]) if (Number.isFinite(n)) out.add(n);
    for (const part of token.split(/[,]/)) if (part && Number.isFinite(Number(part))) out.add(Number(part));
  }
  return [...out];
}

export function valueIsPrinted(value: number, text: string): boolean {
  return printedNumbers(text).some((n) => Math.abs(n - value) < 1e-9);
}

const CHEMISTRY_WORDS: Record<Chemistry, RegExp> = {
  tubular_lead_acid: /tubular|lead|flooded|\bTA\b|\bTT\b/i,
  agm_gel: /\bgel\b|\bagm\b/i,
  lifepo4: /lithium|lifepo|\blfp\b|li-?ion/i,
};

const INVERTER_WORDS = /(?<!non[- ]?)inverter/i;
const NOT_INVERTER_WORDS = /non-?inverter|fixed speed/i;

/** Whether the field's value can be found in a piece of printed text. */
export function fieldAppearsIn(field: ModelField, text: string): boolean {
  if (typeof field.value === "number") return valueIsPrinted(field.value, text);
  if (typeof field.value === "boolean") return (field.value ? INVERTER_WORDS : NOT_INVERTER_WORDS).test(text);
  return CHEMISTRY_WORDS[field.value].test(text);
}

export type InputKind =
  | { kind: "image"; photoId: string; width: number; height: number }
  | { kind: "pdf" }
  | { kind: "text"; text: string };

export function toBox(box: ModelBox, width: number, height: number): Box | null {
  if (!box) return null;
  const left = Math.max(0, Math.min(width, box.left));
  const right = Math.max(0, Math.min(width, box.right));
  const top = Math.max(0, Math.min(height, box.top));
  const bottom = Math.max(0, Math.min(height, box.bottom));
  return right - left >= 2 && bottom - top >= 2 ? [left, top, right, bottom] : null;
}

function toSource(field: { printed: string; box: z.infer<typeof modelBox>; page: number | null }, input: InputKind): Source | null {
  if (input.kind === "image") {
    return { kind: "image", photoId: input.photoId, box: toBox(field.box, input.width, input.height), printed: field.printed };
  }
  if (input.kind === "pdf") return { kind: "pdf", page: Math.max(1, field.page ?? 1), box: null, printed: field.printed };
  const start = input.text.indexOf(field.printed);
  if (start < 0 || field.printed.length === 0) return null;
  return { kind: "text", start, end: start + field.printed.length, printed: field.printed };
}

function checkNumber(field: z.infer<typeof modelNumber>, input: InputKind): Read<number> {
  if (!field || !valueIsPrinted(field.value, field.printed)) return null;
  const source = toSource(field, input);
  if (!source) return null;
  return { value: field.value * MULTIPLIER[field.multiplier], source, confidence: field.confidence };
}

export interface Checked<T> {
  read: T;
  /** Fields the model returned that failed the printed-text check and were dropped. */
  dropped: string[];
}

export function checkLabel(output: LabelModelOutput, input: InputKind): Checked<LabelRead> {
  const dropped: string[] = [];
  const numbers = Object.fromEntries(
    LABEL_NUMBER_FIELDS.map((field) => {
      const read = checkNumber(output[field], input);
      if (output[field] && !read) dropped.push(field);
      return [field, read];
    }),
  ) as Record<(typeof LABEL_NUMBER_FIELDS)[number], Read<number>>;

  let isInverterCompressor: Read<boolean> = null;
  const compressor = output.isInverterCompressor;
  if (compressor) {
    const source = fieldAppearsIn(compressor, compressor.printed) ? toSource(compressor, input) : null;
    if (source) isInverterCompressor = { value: compressor.value, source, confidence: compressor.confidence };
    else dropped.push("isInverterCompressor");
  }

  return {
    read: { applianceType: output.applianceType, name: output.name.trim().slice(0, 60), ...numbers, isInverterCompressor },
    dropped,
  };
}

export function checkQuote(output: QuoteModelOutput, input: InputKind): Checked<QuoteRead> {
  const dropped: string[] = [];
  const numbers = Object.fromEntries(
    QUOTE_NUMBER_FIELDS.map((field) => {
      const read = checkNumber(output[field], input);
      if (output[field] && !read) dropped.push(field);
      return [field, read];
    }),
  ) as Record<(typeof QUOTE_NUMBER_FIELDS)[number], Read<number>>;

  let batteryChemistry: Read<Chemistry> = null;
  const chemistry = output.batteryChemistry;
  if (chemistry) {
    const source = fieldAppearsIn(chemistry, chemistry.printed) ? toSource(chemistry, input) : null;
    if (source) batteryChemistry = { value: chemistry.value, source, confidence: chemistry.confidence };
    else dropped.push("batteryChemistry");
  }
  return { read: { ...numbers, batteryChemistry }, dropped };
}

/** A quote needs an inverter and a battery. */
export function looksLikeQuote(quote: QuoteRead): boolean {
  const inverter = quote.inverterVA ?? quote.inverterWatts;
  const battery = quote.batteryAh ?? quote.batteryKWh;
  return inverter !== null && battery !== null;
}
