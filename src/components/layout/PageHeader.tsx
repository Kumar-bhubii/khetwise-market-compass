import type { ReactNode } from "react";

/** The heading band every page opens with. */
export function PageHeader({ eyebrow, title, intro, children }: { eyebrow: string; title: string; intro: string; children?: ReactNode }) {
  return (
    <section className="field-texture border-b">
      <div className="mx-auto max-w-7xl px-5 py-12 sm:px-8 sm:py-16">
        <p className="eyebrow animate-rise">{eyebrow}</p>
        <h1 style={{ animationDelay: "70ms" }} className="animate-rise section-title mt-3 max-w-3xl">{title}</h1>
        <p style={{ animationDelay: "140ms" }} className="animate-rise mt-4 max-w-2xl text-base leading-7 text-muted-foreground">{intro}</p>
        {children}
      </div>
    </section>
  );
}
