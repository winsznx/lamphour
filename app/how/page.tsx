import type { Metadata } from "next";
import { ScreenPlaceholder } from "@/components/screen-placeholder";
import { copy } from "@/content/copy";

export const metadata: Metadata = { title: `${copy.how.title} | ${copy.brand.name}` };

export default function Page() {
  return <ScreenPlaceholder label={copy.landing.footer.how} title={copy.how.title} />;
}
