import type { Metadata } from "next";
import { copy } from "@/content/copy";
import { Screen } from "@/components/ui";
import { DemoFlat } from "./demo-flat";

export const metadata: Metadata = { title: `${copy.demo.tabs.night} | ${copy.brand.name}` };

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { tab } = await searchParams;
  const initialTab = tab === "review" || tab === "compare" ? tab : "night";
  return (
    <Screen>
      <DemoFlat key={initialTab} month={new Date().getMonth() + 1} initialTab={initialTab} />
    </Screen>
  );
}
