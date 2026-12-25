"use client";

import { useEffect, useState, type ReactNode } from "react";
import type { Box } from "@/lib/schemas";
import { loadPhoto } from "@/lib/storage";

export interface PhotoRef {
  src: string;
  width: number;
  height: number;
}

/** The region the model read, cut from the photo, with a little margin so the digits aren't clipped. */
export function Crop({ photo, box, label }: { photo: PhotoRef; box: Box; label: string }): ReactNode {
  const pad = 0.15;
  const [left, top, right, bottom] = box;
  const w = Math.max(1, right - left);
  const h = Math.max(1, bottom - top);
  const x = Math.max(0, left - w * pad);
  const y = Math.max(0, top - h * pad);
  const cw = Math.min(photo.width - x, w * (1 + 2 * pad));
  const ch = Math.min(photo.height - y, h * (1 + 2 * pad));
  return (
    <svg viewBox={`${x} ${y} ${cw} ${ch}`} role="img" aria-label={label} className="h-16 w-auto max-w-48 rounded-sm bg-hairline" preserveAspectRatio="xMidYMid meet">
      <image href={photo.src} width={photo.width} height={photo.height} />
    </svg>
  );
}

/** The full photo with the region outlined. */
export function OutlinedPhoto({ photo, box, label }: { photo: PhotoRef; box: Box | null; label: string }): ReactNode {
  const stroke = Math.max(2, photo.width / 250);
  return (
    <svg viewBox={`0 0 ${photo.width} ${photo.height}`} role="img" aria-label={label} className="w-full rounded-sm text-ink">
      <image href={photo.src} width={photo.width} height={photo.height} />
      {box ? (
        <>
          <rect x={box[0]} y={box[1]} width={box[2] - box[0]} height={box[3] - box[1]} fill="none" stroke="#0E0E0C" strokeWidth={stroke * 2} />
          <rect x={box[0]} y={box[1]} width={box[2] - box[0]} height={box[3] - box[1]} fill="none" stroke="#F2F0E8" strokeWidth={stroke} />
        </>
      ) : null}
    </svg>
  );
}

/** Reads a photo the person took from this device's storage, as an object URL for as long as it's shown. */
export function useStoredPhoto(photoId: string | null): PhotoRef | null {
  const [photo, setPhoto] = useState<{ id: string; ref: PhotoRef } | null>(null);
  useEffect(() => {
    if (!photoId) return;
    let url: string | null = null;
    let cancelled = false;
    loadPhoto(photoId).then(
      (stored) => {
        if (cancelled || !stored) return;
        url = URL.createObjectURL(stored.blob);
        setPhoto({ id: photoId, ref: { src: url, width: stored.width, height: stored.height } });
      },
      (error: unknown) => console.warn("photo not loaded", error instanceof Error ? error.name : error),
    );
    return () => {
      cancelled = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [photoId]);
  return photo && photo.id === photoId ? photo.ref : null;
}
