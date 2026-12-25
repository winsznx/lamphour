import { z } from "zod";
import { APPLIANCE_TYPES, CHEMISTRIES } from "@/engine/types";

/** [left, top, right, bottom] in pixels of the image the model read. */
export const boxSchema = z.tuple([z.number(), z.number(), z.number(), z.number()]);
export type Box = z.infer<typeof boxSchema>;

export const sourceSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("image"), photoId: z.string(), box: boxSchema.nullable(), printed: z.string() }),
  z.object({ kind: z.literal("pdf"), page: z.number().int().min(1), box: boxSchema.nullable(), printed: z.string() }),
  z.object({ kind: z.literal("text"), start: z.number().int().min(0), end: z.number().int().min(0), printed: z.string() }),
]);
export type Source = z.infer<typeof sourceSchema>;

export const confidenceSchema = z.enum(["clear", "unsure"]);
export type Confidence = z.infer<typeof confidenceSchema>;

function readSchema<T extends z.ZodType>(value: T) {
  return z.object({ value, source: sourceSchema, confidence: confidenceSchema }).nullable();
}

export type Read<T> = { value: T; source: Source; confidence: Confidence } | null;

export const applianceTypeSchema = z.enum(APPLIANCE_TYPES);
export const chemistrySchema = z.enum(CHEMISTRIES);

export const labelReadSchema = z.object({
  applianceType: applianceTypeSchema,
  name: z.string(),
  watts: readSchema(z.number()),
  volts: readSchema(z.number()),
  amps: readSchema(z.number()),
  hertz: readSchema(z.number()),
  powerFactor: readSchema(z.number()),
  isInverterCompressor: readSchema(z.boolean()),
});
export type LabelRead = z.infer<typeof labelReadSchema>;

export const LABEL_NUMBER_FIELDS = ["watts", "volts", "amps", "hertz", "powerFactor"] as const;
export type LabelNumberField = (typeof LABEL_NUMBER_FIELDS)[number];

export const QUOTE_NUMBER_FIELDS = [
  "inverterVA",
  "inverterWatts",
  "inverterSurgeWatts",
  "batteryCount",
  "batteryVolts",
  "batteryAh",
  "batteryKWh",
  "panelCount",
  "panelWatts",
  "chargeControllerAmps",
  "chargerAmps",
  "totalPriceNaira",
] as const;
export type QuoteNumberField = (typeof QUOTE_NUMBER_FIELDS)[number];

export const quoteReadSchema = z.object({
  inverterVA: readSchema(z.number()),
  inverterWatts: readSchema(z.number()),
  inverterSurgeWatts: readSchema(z.number()),
  batteryCount: readSchema(z.number()),
  batteryVolts: readSchema(z.number()),
  batteryAh: readSchema(z.number()),
  batteryKWh: readSchema(z.number()),
  batteryChemistry: readSchema(chemistrySchema),
  panelCount: readSchema(z.number()),
  panelWatts: readSchema(z.number()),
  chargeControllerAmps: readSchema(z.number()),
  chargerAmps: readSchema(z.number()),
  totalPriceNaira: readSchema(z.number()),
});
export type QuoteRead = z.infer<typeof quoteReadSchema>;

export const labelResultSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("label"), label: labelReadSchema, model: z.string(), dropped: z.array(z.string()) }),
  z.object({ kind: z.literal("no-label") }),
  z.object({ kind: z.literal("error"), error: z.enum(["rate-limited", "too-large", "unsupported", "model-unavailable", "bad-request"]) }),
]);
export type LabelResult = z.infer<typeof labelResultSchema>;

export const quoteResultSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("quote"), quote: quoteReadSchema, model: z.string(), dropped: z.array(z.string()) }),
  z.object({ kind: z.literal("not-a-quote") }),
  z.object({ kind: z.literal("error"), error: z.enum(["rate-limited", "too-large", "unsupported", "model-unavailable", "bad-request"]) }),
]);
export type QuoteResult = z.infer<typeof quoteResultSchema>;

export const IMAGE_MEDIA_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;

export const labelRequestSchema = z.object({
  photoId: z.string().min(1).max(100),
  mediaType: z.enum(IMAGE_MEDIA_TYPES),
  data: z.string().min(1),
  width: z.number().int().positive().max(2576),
  height: z.number().int().positive().max(2576),
});
export type LabelRequest = z.infer<typeof labelRequestSchema>;

export const quoteRequestSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("image"),
    photoId: z.string().min(1).max(100),
    mediaType: z.enum(IMAGE_MEDIA_TYPES),
    data: z.string().min(1),
    width: z.number().int().positive().max(2576),
    height: z.number().int().positive().max(2576),
  }),
  z.object({ kind: z.literal("pdf"), data: z.string().min(1) }),
  z.object({ kind: z.literal("blob"), url: z.url() }),
  z.object({ kind: z.literal("text"), text: z.string().min(1).max(20_000) }),
]);
export type QuoteRequest = z.infer<typeof quoteRequestSchema>;
