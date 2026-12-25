import { extractText } from "unpdf";
import { fieldAppearsIn, type ModelField } from "./extraction";

function compact(text: string): string {
  return text.replace(/\s+/g, "").toLowerCase();
}

/** The text layer of each page, or null for a scanned PDF that has none. */
export async function pdfPageTexts(base64: string): Promise<string[] | null> {
  const { text } = await extractText(new Uint8Array(Buffer.from(base64, "base64")), { mergePages: false });
  return text.some((page) => page.trim().length > 0) ? text : null;
}

/**
 * Keeps a PDF value only when the characters the model quoted are on the page it named, in the PDF's own
 * text layer, and hold the value.
 */
export function confirmByPages<F extends string, O extends Record<F, ModelField | null>>(
  output: O,
  fields: readonly F[],
  pages: readonly string[],
): { output: O; refused: F[] } {
  let confirmed = output;
  const refused: F[] = [];
  for (const field of fields) {
    const value = output[field];
    if (!value) continue;
    const page = pages[(value.page ?? 1) - 1];
    const printed = compact(value.printed);
    if (page !== undefined && printed.length > 0 && compact(page).includes(printed) && fieldAppearsIn(value, value.printed)) continue;
    confirmed = { ...confirmed, [field]: null };
    refused.push(field);
  }
  return { output: confirmed, refused };
}
