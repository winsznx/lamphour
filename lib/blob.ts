export const QUOTE_UPLOAD_PREFIX = "quotes/";
export const MAX_QUOTE_PDF_BYTES = 30 * 1024 * 1024;
export const UPLOAD_TOKEN_LIFETIME_MS = 5 * 60_000;
/** Vercel Blob's own expiry, a backstop for an upload that is never read. Reading deletes it at once. */
export const UPLOAD_TTL_DAYS = 1;

/** The store id inside a read-write token, `vercel_blob_rw_<storeId>_<secret>`. */
export function storeIdFromToken(token: string | undefined): string | null {
  if (!token?.startsWith("vercel_blob_rw_")) return null;
  const storeId = token.split("_")[3];
  return storeId && /^[A-Za-z0-9]+$/.test(storeId) ? storeId : null;
}

export function privateStoreHost(storeId: string): string {
  return `${storeId.toLowerCase()}.private.blob.vercel-storage.com`;
}

function isQuotePdfPath(pathname: string): boolean {
  return pathname.startsWith(QUOTE_UPLOAD_PREFIX) && pathname.toLowerCase().endsWith(".pdf") && !pathname.includes("..");
}

/** True only for a quote PDF in this project's own private store. */
export function isQuoteBlobUrl(url: string, storeId: string): boolean {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return false;
  }
  if (parsed.protocol !== "https:" || parsed.port !== "" || parsed.username !== "" || parsed.password !== "") return false;
  if (parsed.hostname !== privateStoreHost(storeId)) return false;
  return isQuotePdfPath(decodeURIComponent(parsed.pathname.slice(1)));
}

export interface QuoteUploadPolicy {
  allowedContentTypes: string[];
  maximumSizeInBytes: number;
  validUntil: number;
  addRandomSuffix: true;
  allowOverwrite: false;
  ttlDays: number;
}

/** The token for one upload: one PDF, under the size cap, valid for five minutes. null refuses the upload. */
export function quoteUploadPolicy(pathname: string, multipart: boolean, now: number): QuoteUploadPolicy | null {
  if (multipart || !isQuotePdfPath(pathname)) return null;
  return {
    allowedContentTypes: ["application/pdf"],
    maximumSizeInBytes: MAX_QUOTE_PDF_BYTES,
    validUntil: now + UPLOAD_TOKEN_LIFETIME_MS,
    addRandomSuffix: true,
    allowOverwrite: false,
    ttlDays: UPLOAD_TTL_DAYS,
  };
}
