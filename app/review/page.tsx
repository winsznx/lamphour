import type { Metadata } from "next";
import { Screen } from "@/components/ui";
import { copy } from "@/content/copy";
import { AuditReview } from "./audit-review";

export const metadata: Metadata = { title: `${copy.demo.tabs.review} | ${copy.brand.name}` };

export default function Page() {
  return (
    <Screen>
      <AuditReview />
    </Screen>
  );
}
