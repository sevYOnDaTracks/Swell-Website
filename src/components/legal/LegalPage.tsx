import type { ReactNode } from "react";
import { Footer } from "@/components/landing/Footer";
import { Navbar } from "@/components/landing/Navbar";
import { T } from "@/components/i18n/Prefs";
import { isTodo, legal } from "@/lib/legal";

export function LegalPage({ title, children }: { title: string; children: ReactNode }) {
  return (
    <>
      <Navbar />
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-16 sm:px-6">
        <T
          fr={null}
          en={
            <p className="mb-6 rounded-lg border border-white/10 bg-surface px-4 py-3 text-sm text-muted">
              Our legal documents are only available in French (no English summary yet).
            </p>
          }
        />
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">{title}</h1>
        <p className="mt-2 text-sm text-muted">
          <T fr="Dernière mise à jour" en="Last updated" /> : {legal.lastUpdate}
        </p>
        <div className="mt-10 space-y-10 text-[15px] leading-relaxed text-foreground/85">{children}</div>
      </main>
      <Footer />
    </>
  );
}

export function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h2 className="text-lg font-semibold text-foreground">{title}</h2>
      <div className="mt-3 space-y-3">{children}</div>
    </section>
  );
}

/** Valeur légale, surlignée tant qu'elle n'est pas renseignée. */
export function V({ children }: { children: string }) {
  return isTodo(children) ? (
    <mark className="rounded bg-amber-300/90 px-1 text-black">[À compléter : {children.replace(/^TODO\s*/, "")}]</mark>
  ) : (
    <>{children}</>
  );
}
