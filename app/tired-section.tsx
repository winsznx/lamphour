"use client";

import { useState, type ReactNode } from "react";
import { Stepper } from "@/components/stepper";
import { copy } from "@/content/copy";
import { DEMO_AUDIT } from "@/data/demo-flat/flat";
import { runNight } from "@/engine/night";
import { activeQuote, nightInput } from "@/lib/audit";
import { percent, roundedClock } from "@/lib/format";

const TIRED = 0.7;

export function TiredSection(): ReactNode {
  const [health, setHealth] = useState(TIRED);
  const quote = activeQuote(DEMO_AUDIT);
  const outcome = quote ? runNight(nightInput({ ...DEMO_AUDIT, health }, quote, false)) : null;
  const result = outcome?.kind === "night" ? outcome.result : null;
  const t = copy.landing.tired;
  return (
    <section className="flex min-h-svh items-center border-t border-hairline py-16">
      <div className="mx-auto w-full max-w-3xl px-4 text-center">
        <p className="text-quiet">{t.label}</p>
        <h2 className="mt-3 text-4xl font-semibold leading-[1.05] tracking-tight sm:text-6xl">{t.claim(percent(TIRED))}</h2>
        <p className="mt-5 text-xl text-quiet">{t.line}</p>
        <p className="mt-12 text-5xl font-semibold tabular-nums sm:text-7xl" aria-live="polite">
          {result ? (result.cutoff.likely === null ? copy.night.reachMorning(percent(result.chargeAtEnd)) : t.lightsOut(roundedClock(result.cutoff.likely))) : null}
        </p>
        <div className="mx-auto mt-8 max-w-md">
          <Stepper
            label={copy.night.health.title}
            value={health}
            min={0.5}
            max={1}
            step={0.05}
            display={copy.night.health.value(percent(health))}
            onChange={setHealth}
            slider
          />
          <p className="mt-2 tabular-nums text-quiet">{copy.night.health.value(percent(health))}</p>
        </div>
      </div>
    </section>
  );
}
