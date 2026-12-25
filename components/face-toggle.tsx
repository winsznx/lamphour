"use client";

import { Moon, Sun } from "lucide-react";
import { useSyncExternalStore, type ReactNode } from "react";
import { copy } from "@/content/copy";

type Face = "night" | "day";
export const FACE_KEY = "lamphour-face";
const KEY = FACE_KEY;
const listeners = new Set<() => void>();

function readFace(): Face {
  return document.documentElement.dataset.face === "day" ? "day" : "night";
}

function setFace(face: Face): void {
  document.documentElement.dataset.face = face;
  try {
    localStorage.setItem(KEY, face);
  } catch (error) {
    console.warn("face not saved", error instanceof Error ? error.name : error);
  }
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Runs before paint, so a saved day face never flashes dark first. */
export const FACE_SCRIPT = `try{if(localStorage.getItem("${KEY}")==="day")document.documentElement.dataset.face="day"}catch(e){console.warn("face not read")}`;

export function FaceToggle(): ReactNode {
  const face = useSyncExternalStore(subscribe, readFace, () => "night" as const);
  const next: Face = face === "night" ? "day" : "night";
  return (
    <button
      type="button"
      onClick={() => setFace(next)}
      className="flex min-h-12 items-center gap-2 rounded-sm px-3 text-quiet hover:text-ink"
      aria-label={next === "day" ? copy.face.toDay : copy.face.toNight}
    >
      {next === "day" ? <Sun size={18} aria-hidden /> : <Moon size={18} aria-hidden />}
      <span className="text-sm">{next === "day" ? copy.face.toDay : copy.face.toNight}</span>
    </button>
  );
}
