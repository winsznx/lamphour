import type { ReactNode } from "react";
import { copy } from "@/content/copy";
import { clock, watts } from "@/lib/format";

/** Panel output across the 24 local hours, typical day solid, poor day dashed. */
export function RefillCurve({ typical, poor }: { typical: readonly number[]; poor: readonly number[] }): ReactNode {
  const peak = Math.max(1, ...typical, ...poor);
  const width = 240;
  const height = 80;
  const path = (values: readonly number[]): string =>
    values.map((v, h) => `${h === 0 ? "M" : "L"} ${((h + 0.5) / 24) * width} ${height - (v / peak) * (height - 4)}`).join(" ");
  const peakHour = typical.indexOf(Math.max(...typical));
  return (
    <figure>
      <svg viewBox={`0 0 ${width} ${height + 14}`} role="img" aria-label={copy.night.refill.curveLabel(watts(Math.max(...typical)), clock(peakHour * 60 + 30))} className="w-full">
        <line x1="0" y1={height} x2={width} y2={height} stroke="var(--color-hairline)" />
        <path d={path(poor)} fill="none" stroke="var(--color-quiet)" strokeWidth="1.5" strokeDasharray="3 3" />
        <path d={path(typical)} fill="none" stroke="currentColor" strokeWidth="2" />
        {[6, 12, 18].map((h) => (
          <text key={h} x={(h / 24) * width} y={height + 12} textAnchor="middle" fontSize="9" fill="var(--color-quiet)">
            {clock(h * 60)}
          </text>
        ))}
      </svg>
      <figcaption className="sr-only">{copy.night.refill.curve}</figcaption>
    </figure>
  );
}
