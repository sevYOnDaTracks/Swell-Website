import Link from "next/link";
import { BellRing, KeyRound, Laptop, LibraryBig, RefreshCw, ShoppingBag } from "lucide-react";
import { AnnouncementBar } from "@/components/home/AnnouncementBar";
import { DownloadButtons } from "@/components/desktop/DownloadButtons";
import { Footer } from "@/components/landing/Footer";
import { Navbar } from "@/components/landing/Navbar";
import { DESKTOP_DOWNLOADS, desktopVersion } from "@/lib/desktop-release";
import { getLang, getT } from "@/lib/i18n-server";
import { SHOP_URL } from "@/lib/sites";

export async function generateMetadata() {
  const t = await getT();
  return {
    alternates: { canonical: `${SHOP_URL}/app` },
    title: t("Swell Audio Desktop — tous tes plugins, installés et à jour", "Swell Audio Desktop — all your plugins, installed and up to date"),
    description: t(
      "L'app gratuite pour Mac et Windows : installe tes plugins Swell en un clic, reçois les mises à jour, retrouve tes licences et achète les nouveautés.",
      "The free app for Mac and Windows: install your Swell plugins in one click, get updates, find your licences and buy new releases.",
    ),
  };
}

export default async function DesktopAppPage() {
  const [lang, version] = await Promise.all([getLang(), desktopVersion()]);
  const L = (fr: string, en: string) => (lang === "en" ? en : fr);

  const features = [
    { Icon: Laptop, title: L("Installation en un clic", "One-click install"), text: L("VST3 et AU posés au bon endroit, sans chercher de dossier.", "VST3 and AU put in the right place, no folder hunting.") },
    { Icon: RefreshCw, title: L("Toujours à jour", "Always up to date"), text: L("L'app repère les nouvelles versions et les installe pour toi.", "The app spots new versions and installs them for you.") },
    { Icon: KeyRound, title: L("Tes licences au même endroit", "All your licences in one place"), text: L("Clés, ordinateurs activés, abonnement et essais.", "Keys, activated computers, subscription and trials.") },
    { Icon: ShoppingBag, title: L("La boutique dans l'app", "The shop inside the app"), text: L("Achète un plugin ou un kit, il arrive dans ta bibliothèque.", "Buy a plugin or a kit, it lands in your library.") },
    { Icon: LibraryBig, title: L("Modes d'emploi et sons", "Manuals and sounds"), text: L("Les guides des plugins et tes drum kits, prêts à ouvrir.", "Plugin guides and your drum kits, ready to open.") },
    { Icon: BellRing, title: L("Discrète", "Stays out of the way"), text: L("Elle tourne dans la barre des menus et te prévient quand il y a du nouveau.", "It sits in the menu bar and lets you know when something's new.") },
  ];

  const steps = [
    [L("Télécharge l'app", "Download the app"), L("Mac (puce Apple ou Intel) ou Windows.", "Mac (Apple chip or Intel) or Windows.")],
    [L("Connecte ton compte", "Sign in"), L("Avec ton compte swell-audio.fr, depuis ton navigateur.", "With your swell-audio.fr account, from your browser.")],
    [L("Clique sur Installer", "Click Install"), L("Tes plugins apparaissent dans ton logiciel au prochain scan.", "Your plugins show up in your DAW on the next scan.")],
  ];

  return (
    <>
      <AnnouncementBar />
      <Navbar />
      <main className="flex-1">
        <section className="mx-auto max-w-4xl px-4 pt-16 pb-12 text-center sm:px-6 sm:pt-24">
          <p className="text-sm font-medium tracking-[0.2em] text-muted uppercase">Swell Audio Desktop</p>
          <h1 className="mt-4 font-condensed text-5xl leading-[0.95] tracking-tight text-balance uppercase sm:text-7xl">
            {L("Tous tes plugins Swell, au même endroit", "All your Swell plugins, in one place")}
          </h1>
          <p className="mx-auto mt-6 max-w-xl text-lg leading-relaxed text-foreground/85">
            {L(
              "Installe, mets à jour et gère tes plugins en un clic. Gratuit, pour Mac et Windows.",
              "Install, update and manage your plugins in one click. Free, for Mac and Windows.",
            )}
          </p>
          <div className="mt-10">
            <DownloadButtons links={DESKTOP_DOWNLOADS} version={version} />
          </div>
        </section>

        <section className="mx-auto max-w-5xl px-4 pb-16 sm:px-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {features.map(({ Icon, title, text }) => (
              <div key={title} className="rounded-2xl border border-white/5 bg-surface p-5">
                <Icon size={20} className="text-muted" />
                <p className="mt-3 font-medium">{title}</p>
                <p className="mt-1 text-sm text-muted">{text}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="mx-auto max-w-5xl px-4 pb-16 sm:px-6">
          <h2 className="text-2xl font-bold tracking-tight">{L("En 3 étapes", "In 3 steps")}</h2>
          <ol className="mt-6 grid gap-4 sm:grid-cols-3">
            {steps.map(([title, text], i) => (
              <li key={title} className="rounded-2xl border border-white/5 bg-surface p-5">
                <span className="text-sm font-semibold text-muted">0{i + 1}</span>
                <p className="mt-2 font-medium">{title}</p>
                <p className="mt-1 text-sm text-muted">{text}</p>
              </li>
            ))}
          </ol>
        </section>

        <section id="premiere-ouverture" className="mx-auto max-w-5xl scroll-mt-24 px-4 pb-24 sm:px-6">
          <h2 className="text-2xl font-bold tracking-tight">{L("Première ouverture", "First launch")}</h2>
          <div className="mt-6 grid gap-4 sm:grid-cols-2">
            <div className="rounded-2xl border border-white/5 bg-surface p-5 text-sm">
              <p className="font-medium">Mac</p>
              <p className="mt-2 text-muted">
                {L(
                  "Ouvre le fichier .dmg et glisse Swell Audio dans Applications. Si macOS refuse de l'ouvrir la première fois : ferme le message, puis Réglages Système > Confidentialité et sécurité, et « Ouvrir quand même » (une seule fois).",
                  "Open the .dmg and drag Swell Audio into Applications. If macOS won't open it the first time: close the message, then System Settings > Privacy & Security, and “Open Anyway” (only once).",
                )}
              </p>
            </div>
            <div className="rounded-2xl border border-white/5 bg-surface p-5 text-sm">
              <p className="font-medium">Windows</p>
              <p className="mt-2 text-muted">
                {L(
                  "Si Edge bloque le téléchargement : clique sur « … » à côté du fichier, puis « Conserver », « Afficher plus » et « Conserver quand même ». Lance ensuite le fichier .exe : l'app s'installe et s'ouvre. Si Windows affiche « Windows a protégé votre ordinateur » : « Informations complémentaires », puis « Exécuter quand même ».",
                  "If Edge blocks the download: click “…” next to the file, then “Keep”, “Show more” and “Keep anyway”. Then run the .exe: the app installs and opens. If Windows shows “Windows protected your PC”: “More info”, then “Run anyway”.",
                )}
              </p>
            </div>
          </div>
          <p className="mt-6 text-sm text-muted">
            {L("Tu préfères installer à la main ?", "Prefer to install by hand?")}{" "}
            <Link href="/boutique/aide" className="underline underline-offset-2">
              {L("Le guide d'installation", "The install guide")}
            </Link>
          </p>
        </section>
      </main>
      <Footer />
    </>
  );
}
