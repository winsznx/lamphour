import type { Metadata } from "next";
import { ScreenPlaceholder } from "@/components/screen-placeholder";
import { copy } from "@/content/copy";

export const metadata: Metadata = { title: `${copy.schedule.title} | ${copy.brand.name}` };

export default function Page() {
  return <ScreenPlaceholder label={copy.schedule.title} title={copy.schedule.plan} />;
}
