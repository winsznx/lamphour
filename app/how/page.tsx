import type { Metadata } from "next";
import { Screen } from "@/components/ui";
import { copy } from "@/content/copy";
import { HowFlat } from "./how-flat";

export const metadata: Metadata = { title: `${copy.how.title} | ${copy.brand.name}` };

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { flat } = await searchParams;
  return (
    <Screen>
      <HowFlat demo={flat === "demo"} />
    </Screen>
  );
}
