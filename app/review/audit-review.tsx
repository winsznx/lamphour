"use client";

import type { ReactNode } from "react";
import { ReviewScreen } from "@/components/review/review-screen";
import { Quiet } from "@/components/ui";
import { copy } from "@/content/copy";
import { useFlat } from "@/lib/audit-store";

export function AuditReview(): ReactNode {
  const { ready, audit, change } = useFlat("device");
  if (!ready) return <Quiet className="text-lg">{copy.night.computing}</Quiet>;
  return <ReviewScreen audit={audit} month={new Date().getMonth() + 1} onChange={change} nightHref="/night" />;
}
