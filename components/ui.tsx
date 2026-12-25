import Link from "next/link";
import type { ButtonHTMLAttributes, ReactNode } from "react";

type Variant = "primary" | "secondary" | "quiet";

const VARIANT: Record<Variant, string> = {
  primary: "bg-ink text-face hover:bg-ink/90 disabled:bg-hairline disabled:text-quiet",
  secondary: "border border-ink/60 text-ink hover:bg-ink/10 disabled:border-hairline disabled:text-quiet",
  quiet: "text-ink underline-offset-4 hover:underline disabled:text-quiet",
};

const BASE =
  "inline-flex min-h-12 items-center justify-center gap-2 rounded-sm px-5 text-base font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink disabled:cursor-not-allowed";

export function Button({ variant = "primary", className = "", ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant }): ReactNode {
  return <button type="button" className={`${BASE} ${VARIANT[variant]} ${className}`} {...props} />;
}

export function ButtonLink({ href, variant = "primary", className = "", children }: { href: string; variant?: Variant; className?: string; children: ReactNode }): ReactNode {
  return (
    <Link href={href} className={`${BASE} ${VARIANT[variant]} ${className}`}>
      {children}
    </Link>
  );
}

export function Card({ title, children, tone = "plain" }: { title?: string; children: ReactNode; tone?: "plain" | "fail" | "morning" }): ReactNode {
  const border = tone === "fail" ? "border-fail" : tone === "morning" ? "border-morning" : "border-hairline";
  return (
    <section className={`rounded-sm border ${border} p-5`}>
      {title ? <h2 className="mb-3 text-lg font-semibold">{title}</h2> : null}
      {children}
    </section>
  );
}

export function Quiet({ children, className = "" }: { children: ReactNode; className?: string }): ReactNode {
  return <p className={`text-quiet ${className}`}>{children}</p>;
}

/** Primary actions sit here, in the bottom third, within reach of one thumb. */
export function BottomBar({ children }: { children: ReactNode }): ReactNode {
  return (
    <div className="fixed inset-x-0 bottom-0 z-10 border-t border-hairline bg-face/95 backdrop-blur-none">
      <div className="mx-auto flex max-w-2xl flex-wrap gap-2 px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">{children}</div>
    </div>
  );
}

export function Screen({ children }: { children: ReactNode }): ReactNode {
  return <main className="mx-auto min-h-svh max-w-2xl px-4 pb-40 pt-6">{children}</main>;
}
