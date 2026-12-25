"use client";

import type { ReactNode } from "react";
import { HowScreen } from "@/components/how/how-screen";
import { Quiet } from "@/components/ui";
import { copy } from "@/content/copy";
import { useFlat } from "@/lib/audit-store";

export function HowFlat({ demo }: { demo: boolean }): ReactNode {
  const { ready, audit, change } = useFlat(demo ? "demo" : "device");
  if (!ready) return <Quiet className="text-lg">{copy.night.computing}</Quiet>;
  return <HowScreen audit={audit} onChange={change} evidenceHref="/evidence" />;
}
