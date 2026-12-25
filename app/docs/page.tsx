import type { Metadata } from "next";
import { ScreenPlaceholder } from "@/components/screen-placeholder";
import { copy } from "@/content/copy";

export const metadata: Metadata = { title: `${copy.docs.title} | ${copy.brand.name}` };

export default function Page() {
  return <ScreenPlaceholder label={copy.docs.title} title={copy.docs.pipeline} />;
}
