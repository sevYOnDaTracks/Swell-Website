import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Check, Download } from "lucide-react";
import { DownloadButtons } from "@/components/desktop/DownloadButtons";
import { HeroMotion } from "./HeroMotion";
import { DESKTOP_DOWNLOADS, desktopVersion } from "@/lib/desktop-release";
import { getLang } from "@/lib/i18n-server";
import { getPublishedProducts } from "@/lib/shop";
import { mediaUrl } from "@/lib/shop-format";

/**
 * Premier écran de l'accueil : télécharger Swell Audio Desktop (Windows, Mac Apple Silicon, Mac Intel).
 * À droite, l'app dessinée avec les vrais visuels des plugins.
 */
export async function HomeDesktopApp() {
  const [lang, version, products] = await Promise.all([getLang(), desktopVersion(), getPublishedProducts()]);
  const L = (fr: string, en: string) => (lang === "en" ? en : fr);
  const plugins = products.filter((p) => p.type === "vst" && p.coverFile).slice(0, 6);

  return (
    <section className="relative isolate overflow-hidden border-b border-white/5">
      <HeroMotion />
      <div className="mx-auto grid min-h-[640px] max-w-7xl items-center gap-12 px-4 py-16 sm:px-6 lg:min-h-[calc(100svh-4rem)] lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] lg:gap-16 lg:py-20">
        <div className="text-center lg:text-left">
          <p className="text-xs font-medium tracking-[0.22em] text-muted uppercase">
            {L("Nouveau · Swell Audio Desktop", "New · Swell Audio Desktop")}
          </p>
          {/* Premier titre de l'accueil : le h1 de la page (la bannière de campagne, en dessous, est un h2). */}
          <h1 className="mt-4 font-condensed text-[clamp(3.75rem,8vw,7.5rem)] leading-[0.9] tracking-tight text-balance uppercase">
            {L("Tous tes plugins installés en un clic", "All your plugins installed in one click")}
          </h1>
          <p className="mx-auto mt-6 max-w-xl text-lg text-foreground/80 lg:mx-0">
            {L(
              "L'app gratuite pour Mac et Windows : installation, mises à jour automatiques, licences, modes d'emploi et boutique, au même endroit.",
              "The free app for Mac and Windows: installs, automatic updates, licences, manuals and the shop, all in one place.",
            )}
          </p>
          <div className="mt-9 flex justify-center lg:justify-start">
            <DownloadButtons links={DESKTOP_DOWNLOADS} version={version} align="start" />
          </div>
          <Link href="/app" className="mt-6 inline-flex items-center gap-1.5 text-sm text-foreground/80 underline-offset-4 hover:underline">
            {L("Tout savoir sur l'app", "Everything about the app")} <ArrowRight size={15} />
          </Link>
        </div>

        <AppPreview plugins={plugins.map((p) => ({ name: p.name, cover: mediaUrl(p.coverFile!) }))} L={L} />
      </div>
    </section>
  );
}

/** L'app dessinée : barre latérale, et la grille des plugins avec leur bouton. */
function AppPreview({ plugins, L }: { plugins: { name: string; cover: string }[]; L: (fr: string, en: string) => string }) {
  const nav = [
    L("Accueil", "Home"),
    L("Mes plugins", "My plugins"),
    L("Kits & extensions", "Kits & extensions"),
    L("Mises à jour", "Updates"),
    L("Boutique", "Store"),
    L("Licences", "Licences"),
  ];
  return (
    <div className="hero-float relative hidden sm:block" aria-hidden>
      <div className="absolute -inset-8 -z-10 rounded-[40px] bg-white/[0.03] blur-2xl" />
      <div className="overflow-hidden rounded-2xl border border-white/10 bg-[#0b0b0b] shadow-[0_40px_120px_rgba(0,0,0,0.65)]">
        <div className="flex items-center gap-1.5 border-b border-white/5 px-4 py-3">
          <span className="size-2.5 rounded-full bg-[#ff5f57]" />
          <span className="size-2.5 rounded-full bg-[#febc2e]" />
          <span className="size-2.5 rounded-full bg-[#28c840]" />
          <span className="ml-3 text-xs text-muted">Swell Audio</span>
        </div>
        <div className="flex">
          <div className="hidden w-40 shrink-0 border-r border-white/5 p-3 md:block">
            <div className="mb-4 flex items-center gap-2.5 px-1.5 pt-1">
              <Image src="/swell-mark.png" alt="" width={28} height={28} />
              <span className="text-sm leading-tight font-semibold">Swell Audio</span>
            </div>
            {nav.map((label, i) => (
              <div key={label} className={`flex items-center justify-between rounded-md px-2 py-1.5 text-xs ${i === 1 ? "bg-white/[0.07] text-foreground" : "text-muted"}`}>
                {label}
                {i === 3 && <span className="rounded-full bg-primary px-1.5 text-[10px] font-semibold text-black">2</span>}
              </div>
            ))}
          </div>
          <div className="min-w-0 flex-1 p-4">
            <div className="mb-3 flex items-center justify-between">
              <span className="text-sm font-semibold">{L("Mes plugins", "My plugins")}</span>
              <span className="inline-flex items-center gap-1.5 rounded-md bg-primary px-2.5 py-1 text-[11px] font-semibold text-black">
                <Download size={11} /> {L("Tout mettre à jour", "Update all")}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
              {plugins.map((p, i) => (
                <div key={p.name} className="overflow-hidden rounded-lg border border-white/5 bg-white/[0.03]">
                  <div className="relative aspect-square">
                    <Image src={p.cover} alt="" fill sizes="(min-width: 1024px) 14vw, 30vw" unoptimized className="object-cover" />
                  </div>
                  <div className="flex items-center justify-between gap-2 p-2">
                    <span className="truncate text-[11px] font-medium">{p.name}</span>
                    {i === 2 ? (
                      <span className="relative h-4 w-12 shrink-0 overflow-hidden rounded bg-white/10">
                        <span className="hero-install-bar absolute inset-y-0 left-0 bg-primary" />
                        <Check size={11} strokeWidth={3} className="hero-install-done absolute inset-0 m-auto text-black" />
                      </span>
                    ) : i % 3 === 2 ? (
                      <span className="shrink-0 rounded bg-primary px-1.5 py-0.5 text-[10px] font-semibold text-black">{L("Installer", "Install")}</span>
                    ) : (
                      <Check size={12} className="shrink-0 text-muted" />
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
