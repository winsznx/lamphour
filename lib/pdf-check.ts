import { extractText, extractTextItems, getDocumentProxy } from "unpdf";
import { fieldAppearsIn, type ModelField } from "./extraction";
import type { Box, QuoteRead, Read } from "./schemas";

function compact(text: string): string {
  return text.replace(/\s+/g, "").toLowerCase();
}

export interface TextRun {
  str: string;
  /** Left edge in PDF points. */
  x: number;
  /** Baseline in PDF points, measured up from the bottom of the page. */
  y: number;
  width: number;
  height: number;
}

export interface PageLayout {
  width: number;
  height: number;
  runs: readonly TextRun[];
}

export interface PdfPages {
  /** The text layer of each page. */
  texts: string[];
  layouts: PageLayout[];
}

/** The text layer of each page with where each run of text sits, or null for a scanned PDF that has none. */
export async function pdfPages(base64: string): Promise<PdfPages | null> {
  const doc = await getDocumentProxy(new Uint8Array(Buffer.from(base64, "base64")));
  const { text } = await extractText(doc, { mergePages: false });
  if (!text.some((page) => page.trim().length > 0)) return null;
  const { items } = await extractTextItems(doc);
  const layouts = await Promise.all(
    items.map(async (runs, i) => {
      const viewport = (await doc.getPage(i + 1)).getViewport({ scale: 1 });
      return { width: viewport.width, height: viewport.height, runs: runs.map(({ str, x, y, width, height }) => ({ str, x, y, width, height })) };
    }),
  );
  return { texts: text, layouts };
}

/**
 * Where on the page the quoted characters sit, in PDF points from the top left, found in the page's own
 * text layer. Characters inside a run are placed by their share of the run's width.
 */
export function boxOnPage(layout: PageLayout, printed: string): Box | null {
  const target = compact(printed);
  if (target.length === 0) return null;
  let joined = "";
  const owner: { run: number; at: number }[] = [];
  layout.runs.forEach((run, i) => {
    const chars = compact(run.str);
    for (let at = 0; at < chars.length; at++) owner.push({ run: i, at });
    joined += chars;
  });
  const start = joined.indexOf(target);
  if (start < 0) return null;
  let left = Infinity;
  let right = -Infinity;
  let top = -Infinity;
  let bottom = Infinity;
  for (const { run: i, at } of owner.slice(start, start + target.length)) {
    const run = layout.runs[i];
    if (!run) continue;
    const share = run.width / Math.max(1, compact(run.str).length);
    left = Math.min(left, run.x + share * at);
    right = Math.max(right, run.x + share * (at + 1));
    bottom = Math.min(bottom, run.y);
    top = Math.max(top, run.y + run.height);
  }
  if (!Number.isFinite(left)) return null;
  const clamp = (v: number, max: number) => Math.max(0, Math.min(max, v));
  return [clamp(left, layout.width), clamp(layout.height - top, layout.height), clamp(right, layout.width), clamp(layout.height - bottom, layout.height)];
}

function boxField<T extends Read<unknown>>(value: T, layouts: readonly PageLayout[]): T {
  if (!value || value.source.kind !== "pdf") return value;
  const layout = layouts[value.source.page - 1];
  return { ...value, source: { ...value.source, box: layout ? boxOnPage(layout, value.source.printed) : null } };
}

/** Gives every PDF value on a quote the box its characters occupy on its page. */
export function withPageBoxes(read: QuoteRead, layouts: readonly PageLayout[]): QuoteRead {
  return {
    inverterVA: boxField(read.inverterVA, layouts),
    inverterWatts: boxField(read.inverterWatts, layouts),
    inverterSurgeWatts: boxField(read.inverterSurgeWatts, layouts),
    batteryCount: boxField(read.batteryCount, layouts),
    batteryVolts: boxField(read.batteryVolts, layouts),
    batteryAh: boxField(read.batteryAh, layouts),
    batteryKWh: boxField(read.batteryKWh, layouts),
    batteryChemistry: boxField(read.batteryChemistry, layouts),
    panelCount: boxField(read.panelCount, layouts),
    panelWatts: boxField(read.panelWatts, layouts),
    chargeControllerAmps: boxField(read.chargeControllerAmps, layouts),
    chargerAmps: boxField(read.chargerAmps, layouts),
    totalPriceNaira: boxField(read.totalPriceNaira, layouts),
  };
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
