import Link from "next/link";
import type { ReactNode } from "react";
import { copy } from "@/content/copy";
import { FaceToggle } from "./face-toggle";

export function SiteHeader(): ReactNode {
  return (
    <header className="no-print mx-auto flex max-w-5xl items-center justify-between px-4 pt-2">
      <Link href="/" className="flex min-h-12 items-center gap-2 text-lg font-semibold">
        <span aria-hidden className="block size-3 rounded-full border-2 border-ink" />
        {copy.brand.name}
      </Link>
      <FaceToggle />
    </header>
  );
}
