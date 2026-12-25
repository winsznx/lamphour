"use client";

import type { ReactNode } from "react";
import { ScheduleScreen } from "@/components/schedule/schedule-screen";
import { Quiet } from "@/components/ui";
import { copy } from "@/content/copy";
import { useFlat } from "@/lib/audit-store";

export function ScheduleFlat({ demo }: { demo: boolean }): ReactNode {
  const { ready, audit } = useFlat(demo ? "demo" : "device");
  if (!ready) return <Quiet className="text-lg">{copy.night.computing}</Quiet>;
  return <ScheduleScreen audit={audit} />;
}
