import type { Metadata } from "next";
import { copy } from "@/content/copy";
import { Screen } from "@/components/ui";
import { DemoFlat } from "./demo-flat";

export const metadata: Metadata = { title: `${copy.demo.tabs.night} | ${copy.brand.name}` };

export default function Page() {
  return (
    <Screen>
      <DemoFlat month={new Date().getMonth() + 1} />
    </Screen>
  );
}
