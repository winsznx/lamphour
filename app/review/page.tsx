import type { Metadata } from "next";
import { ScreenPlaceholder } from "@/components/screen-placeholder";
import { copy } from "@/content/copy";

export const metadata: Metadata = { title: `${copy.demo.tabs.review} | ${copy.brand.name}` };

export default function Page() {
  return <ScreenPlaceholder label={copy.demo.tabs.review} title={copy.review.question.heading} />;
}
