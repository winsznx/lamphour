import type { Metadata } from "next";
import { ScreenPlaceholder } from "@/components/screen-placeholder";
import { copy } from "@/content/copy";

export const metadata: Metadata = { title: `${copy.demo.tabs.night} | ${copy.brand.name}` };

export default function Page() {
  return <ScreenPlaceholder label={copy.demo.tabs.night} title={copy.night.computing} />;
}
