import type { ReactNode } from "react";
import { copy } from "@/content/copy";
import type { NightResult } from "@/engine/types";
import { clock, list, percent, roundedClock, watts } from "@/lib/format";

interface TimelineProps {
  result: NightResult;
  nameOf: (id: string) => string;
  compact?: boolean;
}

/** One row per hour the grid is off. The likely charge is solid, the range a lighter band, the cutoff one yellow mark. */
export function Timeline({ result, nameOf, compact = false }: TimelineProps): ReactNode {
  const cutoff = result.cutoff.likely;
  return (
    <ol aria-label={copy.night.timeline} className="timeline">
      {result.hours.map((row, index) => {
        const low = Math.min(row.charge.early, row.charge.late);
        const high = Math.max(row.charge.early, row.charge.late);
        const startsBeforeCutoff = cutoff !== null && cutoff >= row.startMinute && cutoff < row.startMinute + 60;
        const cutoffAt = startsBeforeCutoff && cutoff !== null ? (cutoff - row.startMinute) / 60 : null;
        const dark = row.afterCutoff && cutoffAt === null;
        const wentOff = list(row.switchedOff.map(nameOf));
        const label = dark
          ? copy.night.hourRowDark(clock(row.startMinute), wentOff)
          : copy.night.hourRow(clock(row.startMinute), percent(low), percent(row.charge.likely), percent(high), watts(row.acWatts));
        return (
          <li
            key={row.startMinute}
            aria-label={label}
            className={`relative grid grid-cols-[3.25rem_1fr_4.5rem] items-center gap-3 border-t border-hairline ${compact ? "py-1.5" : "py-3"} ${dark ? "text-quiet" : ""}`}
          >
            <span className="text-base tabular-nums">{clock(row.startMinute)}</span>
            <span className={`relative block ${compact ? "h-3" : "h-5"} overflow-hidden rounded-sm bg-hairline/50`} aria-hidden>
              {dark ? null : (
                <>
                  <span className="absolute inset-y-0 bg-ink/25" style={{ left: `${low * 100}%`, width: `${(high - low) * 100}%` }} />
                  <span className="timeline-bar absolute inset-y-0 left-0 bg-ink" style={{ width: `${row.charge.likely * 100}%`, animationDelay: `${Math.min(index * 30, 300)}ms` }} />
                </>
              )}
            </span>
            <span className="text-right text-sm tabular-nums text-quiet">{dark ? "" : copy.night.watts(watts(row.acWatts))}</span>
            {cutoffAt !== null && cutoff !== null ? (
              <span className="pointer-events-none absolute left-0 right-[5.25rem] flex -translate-y-1/2 items-center gap-2" style={{ top: `${cutoffAt * 100}%` }} aria-hidden>
                <span className="h-0.5 flex-1 bg-cutoff" />
                <span className="bg-face pl-1 text-sm font-semibold text-cutoff tabular-nums">{roundedClock(cutoff)}</span>
              </span>
            ) : null}
            {!compact && row.switchedOff.length > 0 ? (
              <span className="col-span-3 col-start-2 -mt-1 text-sm text-quiet">{copy.night.went(wentOff)}</span>
            ) : null}
          </li>
        );
      })}
    </ol>
  );
}
