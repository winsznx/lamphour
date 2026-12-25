import type { ReactNode } from "react";
import { copy } from "@/content/copy";
import { watts } from "@/lib/format";

const RADIUS = 80;
const CENTRE = { x: 100, y: 100 };

function point(fraction: number, radius = RADIUS): { x: number; y: number } {
  const angle = Math.PI * (1 - Math.min(1, Math.max(0, fraction)));
  return { x: CENTRE.x + radius * Math.cos(angle), y: CENTRE.y - radius * Math.sin(angle) };
}

function arc(from: number, to: number): string {
  const a = point(from);
  const b = point(to);
  return `M ${a.x} ${a.y} A ${RADIUS} ${RADIUS} 0 0 1 ${b.x} ${b.y}`;
}

/** The worst moment's starting demand against the inverter's surge limit, on a half dial. */
export function SurgeDial({ demand, limit, fails }: { demand: { low: number; likely: number; high: number }; limit: number; fails: boolean }): ReactNode {
  const scale = Math.max(limit * 1.25, demand.high * 1.1);
  const limitPoint = point(limit / scale);
  const limitOuter = point(limit / scale, RADIUS + 12);
  const needle = point(demand.likely / scale, RADIUS - 8);
  const tone = fails ? "text-fail" : "text-ink";
  return (
    <svg viewBox="0 0 200 116" role="img" aria-label={copy.night.surge.dial(watts(demand.likely), watts(limit))} className={`mx-auto w-full max-w-xs ${tone}`}>
      <path d={arc(0, 1)} fill="none" stroke="var(--color-hairline)" strokeWidth="10" />
      <path d={arc(demand.low / scale, demand.high / scale)} fill="none" stroke="currentColor" strokeOpacity="0.3" strokeWidth="10" />
      <line x1={limitPoint.x} y1={limitPoint.y} x2={limitOuter.x} y2={limitOuter.y} stroke="var(--color-quiet)" strokeWidth="2" />
      <line x1={CENTRE.x} y1={CENTRE.y} x2={needle.x} y2={needle.y} stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
      <circle cx={CENTRE.x} cy={CENTRE.y} r="5" fill="currentColor" />
    </svg>
  );
}
