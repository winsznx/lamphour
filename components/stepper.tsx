"use client";

import { Minus, Plus } from "lucide-react";
import type { ReactNode } from "react";
import { copy } from "@/content/copy";

interface StepperProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  display: string;
  onChange: (value: number) => void;
  slider?: boolean;
}

function clamp(value: number, min: number, max: number, step: number): number {
  const stepped = Math.round(value / step) * step;
  return Math.min(max, Math.max(min, Number(stepped.toFixed(6))));
}

/** A value with plus and minus buttons, and an optional slider between them. */
export function Stepper({ label, value, min, max, step, display, onChange, slider = false }: StepperProps): ReactNode {
  return (
    <div className="flex items-center gap-2">
      <button
        type="button"
        aria-label={`${copy.common.minus}: ${label}`}
        className="flex size-12 shrink-0 items-center justify-center rounded-sm border border-hairline disabled:text-quiet"
        disabled={value <= min}
        onClick={() => onChange(clamp(value - step, min, max, step))}
      >
        <Minus size={20} aria-hidden />
      </button>
      {slider ? (
        <input
          type="range"
          aria-label={label}
          aria-valuetext={display}
          min={min}
          max={max}
          step={step}
          value={value}
          onChange={(e) => onChange(clamp(Number(e.target.value), min, max, step))}
          className="h-12 min-w-0 flex-1 accent-current"
        />
      ) : (
        <output className="min-w-20 flex-1 text-center text-lg tabular-nums" aria-live="polite">
          {display}
        </output>
      )}
      <button
        type="button"
        aria-label={`${copy.common.plus}: ${label}`}
        className="flex size-12 shrink-0 items-center justify-center rounded-sm border border-hairline disabled:text-quiet"
        disabled={value >= max}
        onClick={() => onChange(clamp(value + step, min, max, step))}
      >
        <Plus size={20} aria-hidden />
      </button>
    </div>
  );
}
