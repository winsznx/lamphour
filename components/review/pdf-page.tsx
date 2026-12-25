"use client";

import { useEffect, useState } from "react";
import { loadPhoto } from "@/lib/storage";
import type { PhotoRef } from "./photo-crop";

/** Rendering scale: PDF points to pixels, sharp enough to read a crop on a phone. */
export const PDF_RENDER_SCALE = 2;

/** Draws one page of a PDF kept on this device, loading the PDF reader only when a PDF is shown. */
export function usePdfPage(fileId: string | null, page: number): PhotoRef | null {
  const [rendered, setRendered] = useState<{ key: string; ref: PhotoRef } | null>(null);
  const key = `${fileId ?? ""}#${page}`;
  useEffect(() => {
    if (!fileId) return;
    let cancelled = false;
    (async () => {
      const stored = await loadPhoto(fileId);
      if (!stored || cancelled) return;
      const { getDocumentProxy, renderPageAsImage } = await import("unpdf");
      const doc = await getDocumentProxy(new Uint8Array(await stored.blob.arrayBuffer()));
      const viewport = (await doc.getPage(page)).getViewport({ scale: PDF_RENDER_SCALE });
      const src = await renderPageAsImage(doc, page, { scale: PDF_RENDER_SCALE, toDataURL: true, format: "jpeg", quality: 0.9 });
      if (!cancelled) setRendered({ key, ref: { src, width: viewport.width, height: viewport.height } });
    })().catch((error: unknown) => console.warn("pdf page not drawn", error instanceof Error ? error.name : error));
    return () => {
      cancelled = true;
    };
  }, [fileId, page, key]);
  return rendered && rendered.key === key ? rendered.ref : null;
}
