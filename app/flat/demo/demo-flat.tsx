"use client";

import { useState, type ReactNode } from "react";
import { NightScreen } from "@/components/night/night-screen";
import { CompareScreen } from "@/components/compare/compare-screen";
import { ReviewScreen } from "@/components/review/review-screen";
import { ButtonLink } from "@/components/ui";
import { copy } from "@/content/copy";
import { DEMO_IS_SAMPLE } from "@/data/demo-flat/flat";
import { useFlat } from "@/lib/audit-store";

export type DemoTab = "night" | "review" | "compare";
type Tab = DemoTab;
const TABS: readonly Tab[] = ["night", "review", "compare"];

const LINKS = {
  compare: "/flat/demo?tab=compare",
  schedule: "/schedule?flat=demo",
  how: "/how?flat=demo",
  addQuote: "/audit",
  markHours: "/audit",
};

/** The judge path. Everything here comes from fixed data in the repo and no model is called. */
export function DemoFlat({ month, initialTab }: { month: number; initialTab: Tab }): ReactNode {
  const { audit, change } = useFlat("demo");
  const [tab, setTab] = useState<Tab>(initialTab);
  return (
    <>
      <p className="mb-4 border-l-2 border-ink pl-3 text-quiet">{DEMO_IS_SAMPLE ? copy.demo.sampleStrip : copy.demo.strip}</p>
      <div role="tablist" aria-label={copy.brand.name} className="mb-6 flex gap-1 border-b border-hairline">
        {TABS.map((t) => (
          <button
            key={t}
            type="button"
            role="tab"
            aria-selected={tab === t}
            onClick={() => setTab(t)}
            className={`min-h-12 px-3 text-base ${tab === t ? "border-b-2 border-ink font-semibold" : "text-quiet"}`}
          >
            {copy.demo.tabs[t]}
          </button>
        ))}
      </div>
      {tab === "night" ? <NightScreen audit={audit} month={month} onChange={change} links={LINKS} /> : null}
      {tab === "review" ? <ReviewScreen audit={audit} month={month} onChange={change} readOnly nightHref={LINKS.compare} /> : null}
      {tab === "compare" ? <CompareScreen audit={audit} month={month} onChange={change} readOnly addHref="/audit" /> : null}
      <ButtonLink href="/audit" variant="secondary" className="mt-8 w-full">
        {copy.demo.tryYours}
      </ButtonLink>
    </>
  );
}
