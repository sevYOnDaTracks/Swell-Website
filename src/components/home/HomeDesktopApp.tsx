import Link from "next/link";
import { DownloadButtons } from "@/components/desktop/DownloadButtons";
import { DESKTOP_DOWNLOADS, desktopVersion } from "@/lib/desktop-release";
import { getLang } from "@/lib/i18n-server";

/** Premier bloc de l'accueil : télécharger Swell Audio Desktop (Windows, Mac puce Apple, Mac Intel). */
export async function HomeDesktopApp() {
  const [lang, version] = await Promise.all([getLang(), desktopVersion()]);
  const L = (fr: string, en: string) => (lang === "en" ? en : fr);
  return (
    <section className="border-b border-white/5">
      <div className="mx-auto max-w-5xl px-4 py-12 text-center sm:px-6 sm:py-16">
        <p className="text-xs font-medium tracking-[0.22em] text-muted uppercase">{L("Nouveau · Swell Audio Desktop", "New · Swell Audio Desktop")}</p>
        <h2 className="mt-3 font-condensed text-4xl leading-[0.95] tracking-tight text-balance uppercase sm:text-6xl">
          {L("Tes plugins installés et à jour en un clic", "Your plugins installed and up to date in one click")}
        </h2>
        <p className="mx-auto mt-4 max-w-xl text-foreground/80">
          {L(
            "L'app gratuite pour Mac et Windows : installation, mises à jour, licences, modes d'emploi et boutique.",
            "The free app for Mac and Windows: installs, updates, licences, manuals and the shop.",
          )}{" "}
          <Link href="/app" className="underline underline-offset-2">
            {L("En savoir plus", "Learn more")}
          </Link>
        </p>
        <div className="mt-8">
          <DownloadButtons links={DESKTOP_DOWNLOADS} version={version} />
        </div>
      </div>
    </section>
  );
}
