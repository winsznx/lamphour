import type { Metadata } from "next";
import { ScreenPlaceholder } from "@/components/screen-placeholder";
import { copy } from "@/content/copy";

export const metadata: Metadata = { title: `${copy.compare.title} | ${copy.brand.name}` };

export default function Page() {
  return <ScreenPlaceholder label={copy.demo.tabs.compare} title={copy.compare.empty} />;
}
