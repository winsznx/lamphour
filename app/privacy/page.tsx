import type { Metadata } from "next";
import { ScreenPlaceholder } from "@/components/screen-placeholder";
import { copy } from "@/content/copy";

export const metadata: Metadata = { title: `${copy.privacy.title} | ${copy.brand.name}` };

export default function Page() {
  return <ScreenPlaceholder label={copy.privacy.title} title={copy.privacy.rows[0].value} />;
}
