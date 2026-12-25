import { z } from "zod";
import { fieldAppearsIn, toBox, type ModelField } from "./extraction";
import { LABEL_NUMBER_FIELDS, QUOTE_NUMBER_FIELDS } from "./schemas";

export const LABEL_CROP_FIELDS = [...LABEL_NUMBER_FIELDS, "isInverterCompressor"] as const;
export const QUOTE_CROP_FIELDS = [...QUOTE_NUMBER_FIELDS, "batteryChemistry"] as const;

export interface CropRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface CropTarget<F extends string> {
  field: F;
  rect: CropRect;
}

/**
 * The box grown by a margin, so a reader of the crop alone sees whole characters and the unit beside them,
 * but not the neighbouring rows of the label.
 */
export function cropRect(box: readonly [number, number, number, number], width: number, height: number): CropRect {
  const [l, t, r, b] = box;
  const h = b - t;
  const padX = Math.max(16, 0.6 * h);
  const padY = Math.max(10, 0.35 * h);
  const left = Math.max(0, Math.floor(l - padX));
  const top = Math.max(0, Math.floor(t - padY));
  const right = Math.min(width, Math.ceil(r + padX));
  const bottom = Math.min(height, Math.ceil(b + padY));
  return { left, top, width: right - left, height: bottom - top };
}

export function cropTargets<F extends string>(
  output: Readonly<Record<F, ModelField | null>>,
  fields: readonly F[],
  width: number,
  height: number,
): CropTarget<F>[] {
  return fields.flatMap((field) => {
    const value = output[field];
    const box = value ? toBox(value.box, width, height) : null;
    return box ? [{ field, rect: cropRect(box, width, height) }] : [];
  });
}

/**
 * Keeps a photo's value only when it can be found in its own crop, read on its own. A value with no crop,
 * or whose crop reads differently, is refused and named.
 */
export function confirmByCrops<F extends string, O extends Record<F, ModelField | null>>(
  output: O,
  fields: readonly F[],
  cropTexts: ReadonlyMap<F, string>,
): { output: O; refused: F[] } {
  let confirmed = output;
  const refused: F[] = [];
  for (const field of fields) {
    const value = output[field];
    if (!value) continue;
    const text = cropTexts.get(field);
    if (text !== undefined && fieldAppearsIn(value, text)) continue;
    confirmed = { ...confirmed, [field]: null };
    refused.push(field);
  }
  return { output: confirmed, refused };
}

export const cropTextSchema = z.object({
  crops: z.array(z.object({ crop: z.number().int().describe("The crop's number, starting at 1."), text: z.string() })),
});

export const CROP_SYSTEM_PROMPT = `Each image is a small crop cut from a photo of an appliance rating label or a quote for a backup power system.

Copy the characters in each crop exactly as printed, including numbers, units and symbols. Don't correct, complete or guess characters that are cut off or hidden. If a crop has no legible characters, return an empty string for it. Return one entry per crop, numbered as given.`;
