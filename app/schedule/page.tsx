import type { Metadata } from "next";
import { Screen } from "@/components/ui";
import { copy } from "@/content/copy";
import { ScheduleFlat } from "./schedule-flat";

export const metadata: Metadata = { title: `${copy.schedule.title} | ${copy.brand.name}` };

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { flat } = await searchParams;
  return (
    <Screen>
      <ScheduleFlat demo={flat === "demo"} />
    </Screen>
  );
}
