"use client";

import type { ReactNode } from "react";
import { CompareScreen } from "@/components/compare/compare-screen";
import { Quiet } from "@/components/ui";
import { copy } from "@/content/copy";
import { useFlat } from "@/lib/audit-store";

export function CompareFlat({ demo, month }: { demo: boolean; month: number }): ReactNode {
  const { ready, audit, change } = useFlat(demo ? "demo" : "device");
  if (!ready) return <Quiet className="text-lg">{copy.night.computing}</Quiet>;
  return <CompareScreen audit={audit} month={month} onChange={change} readOnly={demo} addHref="/audit?step=quote" />;
}
