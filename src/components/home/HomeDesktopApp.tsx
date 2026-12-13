import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Check, Download, KeyRound, MousePointer2 } from "lucide-react";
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
          <h2 className="mt-4 font-condensed text-[clamp(3.75rem,8vw,7.5rem)] leading-[0.88] tracking-tight text-balance uppercase">
            {L("Tous tes plugins, installés en un clic", "All your plugins, installed in one click")}
          </h2>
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

/** Curseur animé : arrive sur le bouton puis clique (le parent doit être en position relative). */
function Cursor({ className }: { className: string }) {
  return (
    <span className={`dm-cursor ${className} pointer-events-none absolute top-1/2 left-1/2 z-10`}>
      <MousePointer2 size={20} className="fill-white text-black drop-shadow-[0_4px_10px_rgba(0,0,0,0.6)]" strokeWidth={1.5} />
    </span>
  );
}

/**
 * L'app en action, en boucle (12 s, tout en CSS) : un plugin s'installe, « Tout mettre à jour »,
 * puis la licence s'active toute seule. Fenêtre en perspective, avec un reflet qui la balaie.
 */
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
    <div className="relative hidden w-full [perspective:2200px] sm:block lg:max-w-[560px] lg:translate-y-24 lg:justify-self-end" aria-hidden>
      <div className="absolute -inset-10 -z-10 rounded-[48px] bg-white/[0.05] blur-3xl" />
      <div className="dm-window relative overflow-hidden rounded-2xl border border-white/15 bg-[#0b0b0b]/95 shadow-[0_50px_140px_rgba(0,0,0,0.8)] backdrop-blur">
        <div className="dm-shine pointer-events-none absolute inset-y-0 -left-1/2 z-20 w-1/3 bg-gradient-to-r from-transparent via-white/[0.07] to-transparent" />
        <div className="flex items-center gap-1.5 border-b border-white/5 px-4 py-3">
          <span className="size-2.5 rounded-full bg-[#ff5f57]" />
          <span className="size-2.5 rounded-full bg-[#febc2e]" />
          <span className="size-2.5 rounded-full bg-[#28c840]" />
          <span className="ml-3 text-xs text-muted">Swell Audio</span>
        </div>
        <div className="flex">
          <div className="hidden w-40 shrink-0 border-r border-white/5 p-3 md:block">
            <div className="mb-4 flex items-center gap-2 px-2 pt-1">
              <Image src="/swell-mark.png" alt="" width={18} height={18} />
              <span className="text-xs font-semibold">Swell Audio</span>
            </div>
            {nav.map((label, i) => (
              <div key={label} className={`flex items-center justify-between rounded-md px-2 py-1.5 text-xs ${i === 1 ? "bg-white/[0.07] text-foreground" : "text-muted"}`}>
                {label}
                {i === 3 && <span className="dm-badge rounded-full bg-primary px-1.5 text-[10px] font-semibold text-black">2</span>}
              </div>
            ))}
          </div>
          <div className="relative min-w-0 flex-1 p-4">
            <div className="mb-3 flex items-center justify-between">
              <span className="text-sm font-semibold">{L("Mes plugins", "My plugins")}</span>
              <span className="dm-update-btn relative inline-flex items-center gap-1.5 rounded-md bg-primary px-2.5 py-1 text-[11px] font-semibold text-black">
                <Download size={11} /> {L("Tout mettre à jour", "Update all")}
                <Cursor className="dm-cursor-b" />
              </span>
            </div>
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
              {plugins.map((p, i) => (
                <div
                  key={p.name}
                  className="dm-card overflow-hidden rounded-lg border border-white/5 bg-white/[0.03]"
                  style={{ animationDelay: `${0.15 + i * 0.09}s` }}
                >
                  <div className="relative aspect-square">
                    <Image src={p.cover} alt="" fill sizes="(min-width: 1024px) 14vw, 30vw" unoptimized className="object-cover" />
                  </div>
                  <div className="flex h-8 items-center justify-between gap-2 px-2">
                    <span className="truncate text-[11px] font-medium">{p.name}</span>
                    {i === 2 ? (
                      // Le plugin qu'on installe : bouton, barre de progression, puis coche.
                      <span className="relative grid h-5 w-16 shrink-0 place-items-center">
                        <span className="dm-install-btn absolute inset-0 grid place-items-center rounded bg-primary text-[10px] font-semibold text-black">
                          {L("Installer", "Install")}
                        </span>
                        <span className="dm-install-track absolute inset-x-0 top-1/2 h-1 -translate-y-1/2 overflow-hidden rounded-full bg-white/15">
                          <span className="dm-install-bar absolute inset-y-0 left-0 rounded-full bg-primary" />
                        </span>
                        <span className="dm-install-done absolute inset-0 flex items-center justify-end gap-1 text-[10px] text-foreground/80">
                          <Check size={12} strokeWidth={2.5} /> {L("Installé", "Installed")}
                        </span>
                        <Cursor className="dm-cursor-a" />
                      </span>
                    ) : i === 0 ? (
                      // Le plugin mis à jour par « Tout mettre à jour ».
                      <span className="relative grid h-5 w-14 shrink-0 place-items-center">
                        <span className="dm-update-chip absolute inset-0 grid place-items-center rounded-full bg-white/15 text-[10px] font-semibold">1.3 → 1.4</span>
                        <span className="dm-update-done absolute inset-0 flex items-center justify-end">
                          <Check size={12} className="text-muted" />
                        </span>
                      </span>
                    ) : (
                      <Check size={12} className="shrink-0 text-muted" />
                    )}
                  </div>
                </div>
              ))}
            </div>
            <div className="dm-toast absolute right-4 bottom-4 flex items-center gap-2.5 rounded-xl border border-white/15 bg-[#151515] px-3.5 py-2.5 text-xs shadow-2xl">
              <span className="grid size-7 place-items-center rounded-lg bg-primary text-black">
                <KeyRound size={14} />
              </span>
              <span>
                <strong className="block font-semibold">{L("Licence activée", "Licence activated")}</strong>
                <span className="text-muted">{L("Sans rien coller", "Nothing to paste")}</span>
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
