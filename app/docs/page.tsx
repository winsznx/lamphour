import type { Metadata } from "next";
import Link from "next/link";
import { Screen } from "@/components/ui";
import { copy } from "@/content/copy";

export const metadata: Metadata = { title: `${copy.docs.title} | ${copy.brand.name}` };

const SECTIONS = ["pipeline", "schema", "engine", "setup", "evidence"] as const;

export default function Page() {
  return (
    <Screen>
      <h1 className="text-4xl font-semibold">{copy.docs.title}</h1>
      <nav className="mt-6">
        <ul className="flex flex-wrap gap-x-4 gap-y-1">
          {SECTIONS.map((id) => (
            <li key={id}>
              <a href={`#${id}`} className="inline-flex min-h-12 items-center underline underline-offset-2">
                {copy.docs[id].title}
              </a>
            </li>
          ))}
          <li>
            <Link href="/llms.txt" className="inline-flex min-h-12 items-center underline underline-offset-2">
              {copy.docs.llms}
            </Link>
          </li>
        </ul>
      </nav>
      {SECTIONS.map((id) => (
        <section key={id} id={id} className="mt-10 scroll-mt-4">
          <h2 className="text-2xl font-semibold">{copy.docs[id].title}</h2>
          <ol className="mt-3 list-decimal space-y-2 pl-5">
            {copy.docs[id].lines.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ol>
        </section>
      ))}
    </Screen>
  );
}
