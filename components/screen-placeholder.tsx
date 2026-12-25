import type { ReactNode } from "react";

export function ScreenPlaceholder({ label, title }: { label: string; title: string }): ReactNode {
  return (
    <main className="mx-auto flex min-h-svh max-w-2xl flex-col justify-end gap-3 px-5 pb-16">
      <p className="text-sm uppercase tracking-widest text-quiet">{label}</p>
      <h1 className="text-4xl font-semibold leading-tight">{title}</h1>
    </main>
  );
}
