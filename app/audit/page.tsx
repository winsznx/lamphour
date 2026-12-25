import type { Metadata } from "next";
import { ScreenPlaceholder } from "@/components/screen-placeholder";
import { copy } from "@/content/copy";

export const metadata: Metadata = { title: `${copy.audit.steps.appliances} | ${copy.brand.name}` };

export default function Page() {
  return <ScreenPlaceholder label={copy.audit.steps.appliances} title={copy.audit.appliances.title} />;
}
