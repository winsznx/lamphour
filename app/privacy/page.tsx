import type { Metadata } from "next";
import { Screen } from "@/components/ui";
import { copy } from "@/content/copy";
import { DeleteEverything } from "./delete-everything";

export const metadata: Metadata = { title: `${copy.privacy.title} | ${copy.brand.name}` };

export default function Page() {
  return (
    <Screen>
      <h1 className="text-4xl font-semibold">{copy.privacy.title}</h1>
      <dl className="mt-8">
        {copy.privacy.rows.map((row) => (
          <div key={row.name} className="border-t border-hairline py-4">
            <dt className="text-sm text-quiet">{row.name}</dt>
            <dd className="mt-1 text-lg">{row.value}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-2">
        <a href={copy.privacy.retentionUrl} className="inline-flex min-h-12 items-center underline underline-offset-2" rel="noreferrer" target="_blank">
          {copy.privacy.retention}
        </a>
      </p>
      <DeleteEverything />
    </Screen>
  );
}
