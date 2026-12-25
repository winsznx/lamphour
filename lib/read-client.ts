"use client";

import { upload } from "@vercel/blob/client";
import { copy } from "@/content/copy";
import { fileToBase64, prepareImage } from "./images";
import type { SunData } from "./nasa-power";
import { labelResultSchema, quoteResultSchema, type LabelResult, type QuoteRequest, type QuoteResult } from "./schemas";
import { savePhoto } from "./storage";
import type { Place, ReadFailure } from "./audit";
import { MAX_QUOTE_PDF_BYTES, QUOTE_UPLOAD_PREFIX } from "./blob";

export type { ReadFailure };

/** PDFs above this go through temporary Blob storage, below it straight in the request. */
const DIRECT_PDF_BYTES = 3 * 1024 * 1024;


async function post<T>(url: string, body: unknown, parse: (json: unknown) => T | null): Promise<T | { kind: "error"; error: ReadFailure }> {
  if (typeof navigator !== "undefined" && !navigator.onLine) return { kind: "error", error: "offline" };
  let response: Response;
  try {
    response = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  } catch (error) {
    console.warn("read request failed", error instanceof Error ? error.name : error);
    return { kind: "error", error: "offline" };
  }
  if (response.status === 413) return { kind: "error", error: "too-large" };
  const json: unknown = await response.json().catch((error: unknown) => {
    console.warn("read response not json", error instanceof Error ? error.name : error);
    return null;
  });
  return parse(json) ?? { kind: "error", error: response.status === 429 ? "rate-limited" : "model-unavailable" };
}

export interface PhotoReady {
  photoId: string;
  base64: string;
  width: number;
  height: number;
}

export class PhotoFailure extends Error {
  constructor(readonly reason: "unsupported-file" | "storage-failed") {
    super(reason);
  }
}

export function photoFailureReason(error: unknown): ReadFailure {
  return error instanceof PhotoFailure ? error.reason : "storage-failed";
}

/** Shrinks the photo to what the model reads and keeps it on this device for the crops. */
export async function keepPhoto(file: File, photoId: string): Promise<PhotoReady> {
  let image: Awaited<ReturnType<typeof prepareImage>>;
  try {
    image = await prepareImage(file);
  } catch (error) {
    console.warn("photo not decoded", error instanceof Error ? error.name : error);
    throw new PhotoFailure("unsupported-file");
  }
  try {
    await savePhoto(photoId, { blob: image.blob, width: image.width, height: image.height });
  } catch (error) {
    console.warn("photo not saved", error instanceof Error ? error.name : error);
    throw new PhotoFailure("storage-failed");
  }
  return { photoId, base64: image.base64, width: image.width, height: image.height };
}

export function readLabelPhoto(photo: PhotoReady): Promise<LabelResult | { kind: "error"; error: ReadFailure }> {
  return post(
    "/api/read/label",
    { photoId: photo.photoId, mediaType: "image/jpeg", data: photo.base64, width: photo.width, height: photo.height },
    (json) => {
      const parsed = labelResultSchema.safeParse(json);
      return parsed.success ? parsed.data : null;
    },
  );
}

function parseQuote(json: unknown): QuoteResult | null {
  const parsed = quoteResultSchema.safeParse(json);
  return parsed.success ? parsed.data : null;
}

export function readQuoteRequest(request: QuoteRequest): Promise<QuoteResult | { kind: "error"; error: ReadFailure }> {
  return post("/api/read/quote", request, parseQuote);
}

export async function quotePdfRequest(file: File): Promise<QuoteRequest | { kind: "error"; error: ReadFailure }> {
  if (file.size > MAX_QUOTE_PDF_BYTES) return { kind: "error", error: "too-large" };
  if (file.size <= DIRECT_PDF_BYTES) return { kind: "pdf", data: await fileToBase64(file) };
  try {
    const blob = await upload(`${QUOTE_UPLOAD_PREFIX}quote.pdf`, file, {
      access: "private",
      handleUploadUrl: "/api/blob/token",
      contentType: "application/pdf",
    });
    return { kind: "blob", url: blob.url };
  } catch (error) {
    console.warn("pdf upload failed", error instanceof Error ? error.name : error);
    return { kind: "error", error: navigator.onLine ? "upload-failed" : "offline" };
  }
}

export function failureText(error: ReadFailure): string {
  switch (error) {
    case "offline":
      return copy.errors.network;
    case "rate-limited":
      return copy.errors.rateLimited;
    case "too-large":
      return copy.errors.tooLarge;
    case "unsupported-file":
      return copy.errors.unsupportedFile;
    case "scanned-pdf":
      return copy.errors.scannedPdf;
    case "not-configured":
      return copy.errors.notConfigured;
    case "model-unavailable":
      return copy.errors.modelUnavailable;
    case "incomplete":
      return copy.errors.incomplete;
    case "refused":
      return copy.errors.refused;
    case "bad-answer":
      return copy.errors.badAnswer;
    case "rejected":
      return copy.errors.rejected;
    case "bad-request":
      return copy.errors.badRequest;
    case "upload-failed":
      return copy.errors.uploadFailed;
    case "storage-failed":
      return copy.errors.storageFailed;
    default:
      return copy.errors.modelUnavailable;
  }
}

/** Sun data for the house, fetched when the place is chosen. The route uses the likely panel tilt and facing. */
export async function fetchSunFor(place: Place): Promise<SunData | null> {
  const params = new URLSearchParams({
    lat: place.latitude.toFixed(1),
    lon: place.longitude.toFixed(1),
    tz: String(place.utcOffsetMinutes),
  });
  try {
    const response = await fetch(`/api/sun?${params.toString()}`);
    if (!response.ok) return null;
    const json: unknown = await response.json();
    return isSunResult(json) ? json.data : null;
  } catch (error) {
    console.warn("sun data failed", error instanceof Error ? error.name : error);
    return null;
  }
}

function isSunResult(json: unknown): json is { kind: "ok"; data: SunData } {
  if (typeof json !== "object" || json === null || !("kind" in json) || json.kind !== "ok" || !("data" in json)) return false;
  const data = json.data;
  return typeof data === "object" && data !== null && "months" in data && Array.isArray(data.months) && "source" in data && "geometry" in data;
}
