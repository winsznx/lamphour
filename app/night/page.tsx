import type { Metadata } from "next";
import { copy } from "@/content/copy";
import { Screen } from "@/components/ui";
import { AuditNight } from "./audit-night";

export const metadata: Metadata = { title: `${copy.demo.tabs.night} | ${copy.brand.name}` };

export default function Page() {
  return (
    <Screen>
      <AuditNight />
    </Screen>
  );
}
