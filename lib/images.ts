"use client";

const MAX_EDGE = 2000;
const MAX_VISUAL_TOKENS = 4784;
const TILE = 28;

function fits(width: number, height: number): boolean {
  return Math.ceil(width / TILE) * Math.ceil(height / TILE) <= MAX_VISUAL_TOKENS && width <= MAX_EDGE && height <= MAX_EDGE;
}

/** The largest size within a 2,000 px edge that the model reads without scaling it again. */
export function targetSize(width: number, height: number): { width: number; height: number } {
  if (fits(width, height)) return { width, height };
  const aspect = width / height;
  let lo = 1;
  let hi = Math.max(width, height);
  while (lo + 1 < hi) {
    const mid = Math.floor((lo + hi) / 2);
    const w = aspect >= 1 ? mid : Math.max(1, Math.round(mid * aspect));
    const h = aspect >= 1 ? Math.max(1, Math.round(mid / aspect)) : mid;
    if (fits(w, h)) lo = mid;
    else hi = mid;
  }
  return aspect >= 1 ? { width: lo, height: Math.max(1, Math.round(lo / aspect)) } : { width: Math.max(1, Math.round(lo * aspect)), height: lo };
}

export interface PreparedImage {
  blob: Blob;
  base64: string;
  width: number;
  height: number;
  mediaType: "image/jpeg";
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === "string" ? reader.result : "";
      resolve(result.slice(result.indexOf(",") + 1));
    };
    reader.onerror = () => reject(reader.error ?? new Error("read failed"));
    reader.readAsDataURL(blob);
  });
}

/** Resizes a photo in the browser so it passes the 4.5 MB request cap and the model's own limits. */
export async function prepareImage(file: Blob): Promise<PreparedImage> {
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  const size = targetSize(bitmap.width, bitmap.height);
  const canvas = document.createElement("canvas");
  canvas.width = size.width;
  canvas.height = size.height;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("no canvas");
  context.drawImage(bitmap, 0, 0, size.width, size.height);
  bitmap.close();
  const blob = await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("encode failed"))), "image/jpeg", 0.86),
  );
  return { blob, base64: await blobToBase64(blob), width: size.width, height: size.height, mediaType: "image/jpeg" };
}

export function fileToBase64(file: Blob): Promise<string> {
  return blobToBase64(file);
}
