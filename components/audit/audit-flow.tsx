"use client";

import { useState, type ReactNode } from "react";
import { BottomBar, Button, ButtonLink, Quiet } from "@/components/ui";
import { copy } from "@/content/copy";
import { useFlat } from "@/lib/audit-store";
import { STEPS, type Step } from "@/lib/steps";
import { AppliancesStep } from "./appliances-step";
import { GridStep } from "./grid-step";
import { PlaceStep } from "./place-step";
import { QuoteStep } from "./quote-step";


function StepDial({ step, onStep }: { step: Step; onStep: (s: Step) => void }): ReactNode {
  const index = STEPS.indexOf(step);
  return (
    <nav aria-label={copy.audit.stepDial} className="mb-8">
      <p className="mb-2 text-sm text-quiet">{copy.audit.stepOf(index + 1, STEPS.length)}</p>
      <ol className="grid grid-cols-4 gap-1">
        {STEPS.map((s, i) => (
          <li key={s}>
            <button
              type="button"
              onClick={() => onStep(s)}
              aria-current={s === step ? "step" : undefined}
              className={`flex min-h-12 w-full flex-col justify-end border-t-2 pt-1 text-left text-sm ${i <= index ? "border-ink" : "border-hairline text-quiet"} ${s === step ? "font-semibold" : ""}`}
            >
              {copy.audit.steps[s]}
            </button>
          </li>
        ))}
      </ol>
    </nav>
  );
}

export function AuditFlow({ initialStep }: { initialStep: Step }): ReactNode {
  const { ready, audit, change, saveFailed } = useFlat("device");
  const [step, setStep] = useState<Step>(initialStep);
  const index = STEPS.indexOf(step);
  const go = (s: Step): void => {
    setStep(s);
    window.scrollTo({ top: 0 });
  };
  if (!ready) return <Quiet className="text-lg">{copy.night.computing}</Quiet>;
  const previous = STEPS[index - 1];
  const next = STEPS[index + 1];
  return (
    <>
      <StepDial step={step} onStep={go} />
      {saveFailed ? <p className="mb-4 text-fail">{copy.audit.saveFailed}</p> : null}
      {step === "appliances" ? <AppliancesStep audit={audit} onChange={change} /> : null}
      {step === "quote" ? <QuoteStep audit={audit} onChange={change} /> : null}
      {step === "grid" ? <GridStep audit={audit} onChange={change} /> : null}
      {step === "place" ? <PlaceStep audit={audit} onChange={change} /> : null}
      <BottomBar>
        {previous ? (
          <Button variant="secondary" className="flex-1" onClick={() => go(previous)}>
            {copy.audit.back}
          </Button>
        ) : null}
        {next ? (
          <Button className="flex-[2]" onClick={() => go(next)}>
            {copy.audit.next}
          </Button>
        ) : (
          <ButtonLink href="/review" className="flex-[2]">
            {copy.audit.seeNight}
          </ButtonLink>
        )}
      </BottomBar>
    </>
  );
}
