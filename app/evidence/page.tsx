import type { Metadata } from "next";
import { ScreenPlaceholder } from "@/components/screen-placeholder";
import { copy } from "@/content/copy";

export const metadata: Metadata = { title: `${copy.evidence.title} | ${copy.brand.name}` };

export default function Page() {
  return <ScreenPlaceholder label={copy.evidence.title} title={copy.landing.checked.claim} />;
}
