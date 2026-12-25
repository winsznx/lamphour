import type { ReactNode } from "react";
import type { NightResult } from "@/engine/types";
import { clock } from "@/lib/format";

/** The night in one short row: a column of charge per hour, the range as a lighter band, the cutoff one yellow mark. */
export function NightStrip({ result }: { result: NightResult }): ReactNode {
  const { startMinute, durationMinutes } = result.outage;
  const cutoff = result.cutoff.likely;
  const cutoffAt = cutoff === null ? null : (cutoff - startMinute) / durationMinutes;
  return (
    <div aria-hidden>
      <div className="relative flex h-16 items-end gap-1">
        {result.hours.map((row) => {
          const high = Math.max(row.charge.early, row.charge.late);
          return (
            <span key={row.startMinute} className="relative h-full flex-1 overflow-hidden rounded-sm bg-hairline/50">
              <span className="absolute inset-x-0 bottom-0 bg-ink/25" style={{ height: `${high * 100}%` }} />
              <span className="absolute inset-x-0 bottom-0 bg-ink" style={{ height: `${row.charge.likely * 100}%` }} />
            </span>
          );
        })}
        {cutoffAt !== null ? <span className="absolute inset-y-0 w-0.5 bg-cutoff" style={{ left: `${cutoffAt * 100}%` }} /> : null}
      </div>
      <div className="mt-1 flex justify-between text-sm tabular-nums text-quiet">
        <span>{clock(startMinute)}</span>
        <span>{clock(startMinute + durationMinutes)}</span>
      </div>
    </div>
  );
}
