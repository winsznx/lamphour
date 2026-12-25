import type { Metadata } from "next";
import { AuditFlow } from "@/components/audit/audit-flow";
import { Screen } from "@/components/ui";
import { copy } from "@/content/copy";
import { isStep } from "@/lib/steps";

export const metadata: Metadata = { title: `${copy.audit.steps.appliances} | ${copy.brand.name}` };

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { step } = await searchParams;
  const initialStep = isStep(step) ? step : "appliances";
  return (
    <Screen>
      <AuditFlow key={initialStep} initialStep={initialStep} />
    </Screen>
  );
}
