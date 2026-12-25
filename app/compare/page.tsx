import type { Metadata } from "next";
import { Screen } from "@/components/ui";
import { copy } from "@/content/copy";
import { CompareFlat } from "./compare-flat";

export const metadata: Metadata = { title: `${copy.compare.title} | ${copy.brand.name}` };

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { flat } = await searchParams;
  return (
    <Screen>
      <CompareFlat demo={flat === "demo"} month={new Date().getMonth() + 1} />
    </Screen>
  );
}
