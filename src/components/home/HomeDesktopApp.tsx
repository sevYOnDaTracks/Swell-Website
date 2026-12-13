import Image from "next/image";
import { Check, Download } from "lucide-react";
import { DESKTOP_DOWNLOADS } from "@/lib/desktop-release";
import { getLang } from "@/lib/i18n-server";
import { getPublishedProducts } from "@/lib/shop";
import { mediaUrl } from "@/lib/shop-format";
import { AppDownloadCta } from "./AppDownloadCta";

const short = (name: string) => name.replace(/^Swell\s+/, "");

/** Swell Audio Desktop sur l'accueil : ce qu'elle fait, un bouton pour le bon système, et l'app dessinée avec les vrais visuels. */
export async function HomeDesktopApp() {
  const [lang, products] = await Promise.all([getLang(), getPublishedProducts()]);
  const L = (fr: string, en: string) => (lang === "en" ? en : fr);
  const plugins = products.filter((p) => p.type === "vst" && p.coverFile).slice(0, 6);
  const points = [
    L("Un clic pour installer tes plugins, en VST3 et AU, au bon endroit.", "One click installs your plugins, VST3 and AU, in the right place."),
    L("Les mises à jour arrivent toutes seules, avec ce qui change.", "Updates arrive on their own, with what's new."),
    L("Tes licences, les modes d'emploi et les banques de sons au même endroit.", "Your licences, manuals and sound libraries in one place."),
  ];

  return (
    <section id="app" className="scroll-mt-20 border-t border-white/5 bg-surface/40 py-20 sm:py-24">
      <div className="mx-auto grid max-w-6xl items-center gap-12 px-4 sm:px-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:gap-16">
        <div>
          <p className="text-sm font-medium text-muted">Swell Audio Desktop · {L("gratuit, Mac et Windows", "free, Mac and Windows")}</p>
          <h2 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">{L("Installés et à jour, sans y penser", "Installed and up to date, without thinking about it")}</h2>
          <ul className="mt-6 space-y-3 text-foreground/85">
            {points.map((p) => (
              <li key={p} className="flex gap-3">
                <Check size={18} className="mt-0.5 shrink-0" />
                {p}
              </li>
            ))}
          </ul>
          <div className="mt-8">
            <AppDownloadCta links={DESKTOP_DOWNLOADS} />
          </div>
        </div>

        <AppPreview plugins={plugins.map((p) => ({ name: short(p.name), cover: mediaUrl(p.coverFile!) }))} L={L} />
      </div>
    </section>
  );
}

/** L'app dessinée : barre latérale, et la grille des plugins avec leur état. */
function AppPreview({ plugins, L }: { plugins: { name: string; cover: string }[]; L: (fr: string, en: string) => string }) {
  const nav = [L("Accueil", "Home"), L("Mes plugins", "My plugins"), L("Mises à jour", "Updates"), L("Boutique", "Store"), L("Licences", "Licences")];
  // État de chaque plugin dans la maquette : installé, une mise à jour, un à installer.
  const state = (i: number) => (i === 1 ? "update" : i === 4 ? "install" : "ok");
  return (
    <div className="relative hidden sm:block" aria-hidden>
      <div className="overflow-hidden rounded-2xl border border-white/10 bg-[#0b0b0b] shadow-[0_40px_120px_rgba(0,0,0,0.65)]">
        <div className="flex items-center gap-1.5 border-b border-white/5 px-4 py-3">
          <span className="size-2.5 rounded-full bg-white/15" />
          <span className="size-2.5 rounded-full bg-white/15" />
          <span className="size-2.5 rounded-full bg-white/15" />
          <span className="ml-3 text-xs text-muted">Swell Audio</span>
        </div>
        <div className="flex">
          <div className="hidden w-36 shrink-0 border-r border-white/5 p-3 md:block">
            <div className="mb-4 flex items-center gap-2 px-1.5 pt-1">
              <Image src="/swell-mark.png" alt="" width={24} height={24} />
              <span className="text-[13px] leading-tight font-semibold">Swell Audio</span>
            </div>
            {nav.map((label, i) => (
              <div key={label} className={`flex items-center justify-between rounded-md px-2 py-1.5 text-xs ${i === 1 ? "bg-white/[0.07] text-foreground" : "text-muted"}`}>
                {label}
                {i === 2 && <span className="rounded-full bg-primary px-1.5 text-[10px] font-semibold text-black">1</span>}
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
            <div className="grid grid-cols-3 gap-3">
              {plugins.map((p, i) => (
                <div key={p.name} className="overflow-hidden rounded-lg border border-white/5 bg-white/[0.03]">
                  <div className="relative aspect-square">
                    <Image src={p.cover} alt="" fill sizes="(min-width: 1024px) 12vw, 25vw" unoptimized className="object-cover" />
                  </div>
                  <div className="flex items-center justify-between gap-1.5 p-2">
                    <span className="truncate text-[11px] font-medium">{p.name}</span>
                    {state(i) === "ok" ? (
                      <Check size={12} className="shrink-0 text-muted" />
                    ) : (
                      <span className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] font-semibold ${state(i) === "install" ? "bg-primary text-black" : "border border-white/20"}`}>
                        {state(i) === "install" ? L("Installer", "Install") : L("Mettre à jour", "Update")}
                      </span>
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
