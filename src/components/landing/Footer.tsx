import Link from "next/link";
import { T } from "@/components/i18n/Prefs";
import { PrefsSwitcher } from "@/components/i18n/PrefsSwitcher";
import { footerLinksBySite } from "@/lib/content";
import type { Site } from "@/lib/sites";
import { Logo } from "./Logo";

export function CallToAction({ site = "mix" }: { site?: Site }) {
  if (site === "shop") return null;
  return (
    <section className="px-4 pb-24 sm:px-6">
      <div className="relative mx-auto max-w-6xl overflow-hidden rounded-3xl border border-white/10 bg-surface px-6 py-16 text-center">
        <div className="pointer-events-none absolute -bottom-32 left-1/2 h-64 w-[700px] -translate-x-1/2 rounded-full bg-white/[0.08] blur-[100px]" />
        <h2 className="relative text-3xl font-bold tracking-tight sm:text-4xl">
          Prêt à passer au <span className="text-gradient">niveau supérieur</span> ?
        </h2>
        <p className="relative mx-auto mt-4 max-w-md text-muted">
          Crée ton compte gratuitement et réserve ta première session.
        </p>
        <Link
          href="/inscription"
          className="relative mt-8 inline-block rounded-lg bg-primary px-6 py-3 font-medium text-black transition-colors hover:bg-neutral-200"
        >
          Créer mon compte
        </Link>
      </div>
    </section>
  );
}

const legalLinks = [
  { href: "/mentions-legales", label: "Mentions légales", labelEn: "Legal notice" },
  { href: "/cgv", label: "CGV", labelEn: "Terms of sale" },
  { href: "/confidentialite", label: "Confidentialité", labelEn: "Privacy" },
];

export function Footer({ site = "shop" }: { site?: Site }) {
  const navLinks = footerLinksBySite[site];
  return (
    <footer className="border-t border-white/5 py-10">
      <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-6 px-4 sm:flex-row sm:px-6">
        <Logo />
        <ul className="flex flex-wrap justify-center gap-6 text-sm text-muted">
          {navLinks.map((l) => (
            <li key={l.href}>
              <Link href={l.href} className="hover:text-foreground">
                {l.labelEn ? <T fr={l.label} en={l.labelEn} /> : l.label}
              </Link>
            </li>
          ))}
        </ul>
        <p className="text-xs text-muted">© 2026 Swell Audio</p>
      </div>
      <div className="mx-auto mt-6 flex max-w-6xl flex-col-reverse items-center gap-4 px-4 sm:flex-row sm:justify-between sm:px-6">
        {/* Langue et devise : boutique seulement (le site mix reste en français). */}
        {site === "shop" ? <PrefsSwitcher /> : <span />}
        <ul className="flex flex-wrap justify-center gap-x-5 gap-y-2 text-xs text-muted/80">
          {legalLinks.map((l) => (
            <li key={l.href}>
              <Link href={l.href} className="hover:text-foreground">
                <T fr={l.label} en={l.labelEn} />
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </footer>
  );
}
