"use client";

import type { ReactNode } from "react";
import { NightScreen } from "@/components/night/night-screen";
import { Quiet } from "@/components/ui";
import { copy } from "@/content/copy";
import { useFlat } from "@/lib/audit-store";
import { fetchSunFor } from "@/lib/read-client";

const LINKS = {
  compare: "/compare",
  schedule: "/schedule",
  how: "/how",
  addQuote: "/audit?step=quote",
  markHours: "/audit?step=grid",
};

export function AuditNight(): ReactNode {
  const { ready, audit, change } = useFlat("device");
  if (!ready) return <Quiet className="text-lg">{copy.night.computing}</Quiet>;
  const place = audit.place;
  const retrySun = place
    ? (): void => {
        void fetchSunFor(place).then((sun) => {
          if (sun) change((a) => ({ ...a, sun }));
        });
      }
    : undefined;
  return <NightScreen audit={audit} month={new Date().getMonth() + 1} onChange={change} links={LINKS} {...(retrySun ? { onRetrySun: retrySun } : {})} />;
}
