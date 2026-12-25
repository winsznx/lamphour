"use client";

import { Lock, LockOpen } from "lucide-react";
import { useRef, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import { Stepper } from "@/components/stepper";
import { Quiet } from "@/components/ui";
import { copy } from "@/content/copy";
import type { Audit, AuditAppliance } from "@/lib/audit";
import type { AuditChange } from "@/lib/audit-store";
import { clock } from "@/lib/format";
import { hourBlocks } from "@/lib/hours";

const SIZE = 300;
const C = SIZE / 2;
const OUTER = 146;
const INNER = 96;

function polar(radius: number, hour: number): { x: number; y: number } {
  const angle = (hour / 24) * 2 * Math.PI - Math.PI / 2;
  return { x: C + radius * Math.cos(angle), y: C + radius * Math.sin(angle) };
}

function segment(hour: number): string {
  const gap = 0.04;
  const a = polar(OUTER, hour + gap);
  const b = polar(OUTER, hour + 1 - gap);
  const c = polar(INNER, hour + 1 - gap);
  const d = polar(INNER, hour + gap);
  return `M ${a.x} ${a.y} A ${OUTER} ${OUTER} 0 0 1 ${b.x} ${b.y} L ${c.x} ${c.y} A ${INNER} ${INNER} 0 0 0 ${d.x} ${d.y} Z`;
}

/** Hours between from and to on the ring. from === to means every hour. */
export function hoursBetween(from: number, to: number): boolean[] {
  return Array.from({ length: 24 }, (_, h) => (from === to ? true : from < to ? h >= from && h < to : h >= from || h < to));
}

function Ring({ hours, onChange }: { hours: readonly boolean[]; onChange: (hours: boolean[]) => void }): ReactNode {
  const paint = useRef<boolean | null>(null);
  const working = useRef<boolean[]>([]);

  const hourAt = (event: PointerEvent<SVGSVGElement>): number | null => {
    const rect = event.currentTarget.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width) * SIZE - C;
    const y = ((event.clientY - rect.top) / rect.height) * SIZE - C;
    const r = Math.hypot(x, y);
    if (r < INNER - 20 || r > OUTER + 10) return null;
    const angle = (Math.atan2(y, x) + Math.PI / 2 + 2 * Math.PI) % (2 * Math.PI);
    return Math.floor((angle / (2 * Math.PI)) * 24) % 24;
  };

  const paintHour = (hour: number, value: boolean): void => {
    if (working.current[hour] === value) return;
    const next = [...working.current];
    next[hour] = value;
    working.current = next;
    onChange(next);
  };

  const toggle = (hour: number): void => onChange(hours.map((off, h) => (h === hour ? !off : off)));

  return (
    <svg
      viewBox={`0 0 ${SIZE} ${SIZE}`}
      className="mx-auto w-full max-w-80 touch-none select-none"
      role="group"
      aria-label={copy.audit.grid.ring}
      onPointerDown={(e) => {
        const hour = hourAt(e);
        if (hour === null) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        working.current = [...hours];
        paint.current = !hours[hour];
        paintHour(hour, paint.current);
      }}
      onPointerMove={(e) => {
        if (paint.current === null) return;
        const hour = hourAt(e);
        if (hour !== null) paintHour(hour, paint.current);
      }}
      onPointerUp={() => {
        paint.current = null;
      }}
      onPointerCancel={() => {
        paint.current = null;
      }}
    >
      {hours.map((off, h) => (
        <path
          key={h}
          d={segment(h)}
          role="switch"
          aria-checked={off}
          aria-label={copy.audit.grid.hour(clock(h * 60), off)}
          tabIndex={0}
          onKeyDown={(e: KeyboardEvent<SVGPathElement>) => {
            if (e.key === " " || e.key === "Enter") {
              e.preventDefault();
              toggle(h);
            }
          }}
          className={`cursor-pointer outline-none focus-visible:stroke-ink focus-visible:stroke-2 ${off ? "fill-ink" : "fill-hairline"}`}
        />
      ))}
      {[0, 6, 12, 18].map((h) => {
        const p = polar(INNER - 18, h);
        return (
          <text key={h} x={p.x} y={p.y} textAnchor="middle" dominantBaseline="middle" fontSize="13" className="fill-quiet" aria-hidden>
            {clock(h * 60)}
          </text>
        );
      })}
    </svg>
  );
}

function RunsRow({ appliance, onChange }: { appliance: AuditAppliance; onChange: AuditChange }): ReactNode {
  const blocks = hourBlocks(appliance.runs);
  const first = blocks[0];
  const from = first ? first[0] : 0;
  const to = first ? first[1] % 24 : 0;
  const update = (change: Partial<AuditAppliance>): void =>
    onChange((a) => ({ ...a, appliances: a.appliances.map((x) => (x.id === appliance.id ? { ...x, ...change } : x)), plan: null }));
  return (
    <li className="border-t border-hairline py-4">
      <div className="flex items-center justify-between gap-2">
        <p className="text-lg font-semibold">{appliance.name}</p>
        <button
          type="button"
          aria-pressed={appliance.locked}
          onClick={() => update({ locked: !appliance.locked })}
          className={`flex min-h-12 items-center gap-2 rounded-sm border px-3 text-sm ${appliance.locked ? "border-ink" : "border-hairline text-quiet"}`}
        >
          {appliance.locked ? <Lock size={16} aria-hidden /> : <LockOpen size={16} aria-hidden />}
          {appliance.locked ? copy.audit.grid.lock : copy.audit.grid.unlock}
        </button>
      </div>
      <div className="mt-3 grid gap-2 sm:grid-cols-2">
        <div>
          <p className="mb-1 text-sm text-quiet">{copy.audit.grid.from}</p>
          <Stepper label={copy.audit.grid.runsFrom(appliance.name)} value={from} min={0} max={23} step={1} display={clock(from * 60)} onChange={(v) => update({ runs: hoursBetween(v, to) })} />
        </div>
        <div>
          <p className="mb-1 text-sm text-quiet">{copy.audit.grid.to}</p>
          <Stepper label={copy.audit.grid.runsTo(appliance.name)} value={to} min={0} max={23} step={1} display={clock(to * 60)} onChange={(v) => update({ runs: hoursBetween(from, v) })} />
        </div>
      </div>
      {from === to ? <Quiet className="mt-2 text-sm">{copy.schedule.allDay}</Quiet> : null}
    </li>
  );
}

function offLine(hours: readonly boolean[]): string {
  const blocks = hourBlocks(hours);
  if (blocks.length === 0) return copy.audit.grid.noneOff;
  return blocks.map(([a, b]) => copy.audit.grid.offHours(clock(a * 60), clock(b * 60))).join(". ");
}

export function GridStep({ audit, onChange }: { audit: Audit; onChange: AuditChange }): ReactNode {
  return (
    <section>
      <h1 className="text-3xl font-semibold leading-tight">{copy.audit.grid.title}</h1>
      <Quiet className="mt-2">{copy.audit.grid.ringHint}</Quiet>
      <div className="mt-6">
        <Ring hours={audit.gridOff} onChange={(gridOff) => onChange((a) => ({ ...a, gridOff, plan: null }))} />
        <p className="mt-4 text-center text-xl tabular-nums" aria-live="polite">
          {offLine(audit.gridOff)}
        </p>
      </div>
      {audit.appliances.length > 0 ? (
        <>
          <h2 className="mt-10 text-2xl font-semibold">{copy.audit.grid.runsTitle}</h2>
          <ul className="mt-2">
            {audit.appliances.map((a) => (
              <RunsRow key={a.id} appliance={a} onChange={onChange} />
            ))}
          </ul>
        </>
      ) : null}
    </section>
  );
}
