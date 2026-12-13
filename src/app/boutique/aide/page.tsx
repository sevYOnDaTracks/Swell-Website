import { SHOP_URL } from "@/lib/sites";
import Link from "next/link";
import { DesktopAppBanner } from "@/components/desktop/DesktopAppBanner";
import type { ComponentType, ReactNode } from "react";
import { Apple, Download, KeyRound, Laptop, MonitorCheck, Plus, RefreshCw } from "lucide-react";
import { Footer } from "@/components/landing/Footer";
import { Navbar } from "@/components/landing/Navbar";
import { CopyCommand } from "@/components/shop/CopyCommand";
import { legal } from "@/lib/legal";
import { getLang, getT } from "@/lib/i18n-server";

export async function generateMetadata() {
  const t = await getT();
  return {
    alternates: { canonical: `${SHOP_URL}/boutique/aide` },
    title: t("Installer et activer un plugin — Swell", "Install and activate a plugin — Swell"),
    description: t(
      "Télécharger, installer sur Mac ou Windows, faire apparaître le plugin dans ton logiciel et coller ta clé de licence.",
      "Download, install on Mac or Windows, get the plugin showing up in your DAW and paste your licence key.",
    ),
  };
}

// Choix du texte selon la langue : chaîne pour les chaînes, JSX pour le reste.
type Pick = { (fr: string, en: string): string; (fr: ReactNode, en: ReactNode): ReactNode };

const getSteps = (L: Pick) => [
  { id: "telecharger", label: L("Télécharger", "Download"), Icon: Download },
  { id: "installer", label: L("Installer", "Install"), Icon: Laptop },
  { id: "daw", label: L("Trouver dans le logiciel", "Find it in your DAW"), Icon: RefreshCw },
  { id: "activer", label: L("Activer la clé", "Activate your key"), Icon: KeyRound },
  { id: "ordinateurs", label: L("Changer d'ordinateur", "Switch computers"), Icon: MonitorCheck },
];

const getFaq = (L: Pick): { q: string; a: ReactNode }[] => [
  {
    q: L("macOS dit que le plugin est endommagé ou ne peut pas être ouvert", "macOS says the plugin is damaged or can't be opened"),
    a: (
      <>
        {L(
          <>
            Ça arrive surtout avec une ancienne version installée à la main. Ouvre l&apos;app Terminal, colle cette commande,
            appuie sur Entrée et tape ton mot de passe Mac (rien ne s&apos;affiche pendant que tu tapes, c&apos;est normal), puis
            relance ton logiciel :
          </>,
          <>
            This mostly happens with an older version installed by hand. Open the Terminal app, paste this command, press Enter and
            type your Mac password (nothing shows while you type, that&apos;s normal), then restart your DAW:
          </>,
        )}
        <CopyCommand>sudo xattr -dr com.apple.quarantine /Library/Audio/Plug-Ins/VST3 /Library/Audio/Plug-Ins/Components</CopyCommand>
      </>
    ),
  },
  {
    q: L("Le plugin n'apparaît pas dans mon logiciel", "The plugin doesn't show up in my DAW"),
    a: L(
      <>
        Relance la recherche des plugins (voir <a href="#daw" className="underline">Trouver dans le logiciel</a>). Sur Mac,
        vérifie que tu n&apos;as pas décoché le format de ton logiciel pendant l&apos;installation : Logic Pro utilise
        l&apos;Audio Unit, les autres le VST3. Relancer l&apos;installateur ne fait rien perdre.
      </>,
      <>
        Run a plugin scan again (see <a href="#daw" className="underline">Find it in your DAW</a>). On Mac, check you didn&apos;t
        untick your DAW&apos;s format during installation: Logic Pro uses the Audio Unit, the others use VST3. Running the
        installer again won&apos;t lose anything.
      </>,
    ),
  },
  {
    q: L("Ctrl+V ou Cmd+V ne colle pas ma clé", "Ctrl+V or Cmd+V won't paste my key"),
    a: L(
      "Certains logiciels gardent le clavier pour eux. Fais un clic droit dans le champ de la clé, puis Coller.",
      "Some DAWs keep the keyboard for themselves. Right-click in the key field, then Paste.",
    ),
  },
  {
    q: L("« Cette licence est déjà activée sur 3 ordinateurs »", "“This licence is already activated on 3 computers”"),
    a: L(
      <>
        Retire un ancien ordinateur depuis <Link href="/compte/plugins" className="underline">Mon espace &gt; Mes plugins</Link>,
        puis clique à nouveau sur Activer dans le plugin.
      </>,
      <>
        Remove an old computer from <Link href="/compte/plugins" className="underline">My account &gt; My plugins</Link>, then
        click Activate again in the plugin.
      </>,
    ),
  },
  {
    q: L("« Impossible de joindre swell-audio.fr »", "“Can't reach swell-audio.fr”"),
    a: L(
      "L'activation a besoin d'internet une seule fois. Vérifie ta connexion (et ton pare-feu ou antivirus), puis réessaie. Ensuite, le plugin marche hors ligne.",
      "Activation needs the internet just once. Check your connection (and your firewall or antivirus), then try again. After that, the plugin works offline.",
    ),
  },
  {
    q: L("Le son est coupé", "The sound cuts out"),
    a: L(
      "Le plugin n'est pas activé, ou ton essai est terminé. Clique sur le bandeau en bas du plugin pour coller ta clé. Si tu viens d'acheter après un essai, clique simplement sur Activer : ta clé d'essai est devenue définitive.",
      "The plugin isn't activated, or your trial has ended. Click the banner at the bottom of the plugin to paste your key. If you just bought it after a trial, simply click Activate: your trial key is now permanent.",
    ),
  },
];

function Step({ id, n, title, children }: { id: string; n: number; title: string; children: ReactNode }) {
  return (
    <section id={id} className="scroll-mt-24 rounded-2xl border border-white/5 bg-surface p-5 sm:p-7">
      <div className="flex items-center gap-3">
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary text-sm font-bold text-black">{n}</span>
        <h2 className="text-xl font-semibold tracking-tight">{title}</h2>
      </div>
      <div className="mt-4 space-y-3 text-[15px] leading-relaxed text-foreground/85">{children}</div>
    </section>
  );
}

function Platform({ title, Icon, children }: { title: string; Icon: ComponentType<{ size?: number }>; children: ReactNode }) {
  return (
    <div className="min-w-0 rounded-xl border border-white/5 bg-background/40 p-4 sm:p-5">
      <p className="flex items-center gap-2 font-semibold">
        <Icon size={17} /> {title}
      </p>
      <div className="mt-3 space-y-3 text-sm leading-relaxed text-foreground/85">{children}</div>
    </div>
  );
}

function WindowsIcon({ size = 17 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden>
      <path d="M3 5.5 10.5 4.4v7.1H3zM11.5 4.3 21 3v8.5h-9.5zM3 12.5h7.5v7.1L3 18.5zM11.5 12.5H21V21l-9.5-1.3z" />
    </svg>
  );
}

export default async function PluginHelpPage() {
  const lang = await getLang();
  const L = ((fr: ReactNode, en: ReactNode) => (lang === "en" ? en : fr)) as Pick;
  const steps = getSteps(L);
  const faq = getFaq(L);
  const myPlugins = (
    <Link href="/compte/plugins" className="underline">
      {L(<>Mon espace &gt; Mes plugins</>, <>My account &gt; My plugins</>)}
    </Link>
  );

  return (
    <>
      <Navbar />
      <main className="flex-1">
        <section className="border-b border-white/5">
          <div className="mx-auto max-w-3xl px-4 pb-10 pt-16 sm:px-6">
            <p className="text-sm font-medium text-accent">
              <Link href="/boutique" className="hover:underline">
                Plugins
              </Link>{" "}
              · {L("Aide", "Help")}
            </p>
            <h1 className="mt-2 text-3xl font-bold tracking-tight sm:text-5xl">{L("Installer et activer ton plugin", "Install and activate your plugin")}</h1>
            <p className="mt-3 max-w-xl text-muted">
              {L(
                "C'est pareil pour tous les plugins Swell : un installateur à lancer, une clé à coller. Internet est nécessaire une seule fois, pour l'activation.",
                "It's the same for every Swell plugin: one installer to run, one key to paste. You only need the internet once, to activate.",
              )}
            </p>
            <div className="mt-6">
              <DesktopAppBanner lang={lang} />
            </div>
            <nav className="mt-8 flex flex-wrap gap-2" aria-label={L("Étapes", "Steps")}>
              {steps.map(({ id, label, Icon }, i) => (
                <a
                  key={id}
                  href={`#${id}`}
                  className="inline-flex items-center gap-1.5 rounded-full border border-white/10 px-3 py-1.5 text-sm text-muted transition-colors hover:bg-white/10 hover:text-foreground"
                >
                  <Icon size={14} /> {i + 1}. {label}
                </a>
              ))}
            </nav>
          </div>
        </section>

        <div className="mx-auto max-w-3xl space-y-4 px-4 py-10 sm:px-6">
          <Step id="telecharger" n={1} title={L("Télécharger", "Download")}>
            {L(
              <>
                <p>
                  Va dans <Link href="/compte/plugins" className="font-medium underline">Mon espace &gt; Mes plugins</Link> et clique
                  sur <strong>Mac</strong> ou <strong>Windows</strong> : tu reçois l&apos;installateur du plugin dans un fichier{" "}
                  <strong>.zip</strong> (certains navigateurs bloquent les installateurs téléchargés directement).
                </p>
                <p>
                  Double-clique sur le <strong>.zip</strong> pour le décompresser (sur Windows : clic droit &gt;{" "}
                  <strong>Extraire tout</strong>). Tu obtiens l&apos;installateur : un fichier <strong>.pkg</strong> sur Mac,{" "}
                  <strong>.exe</strong> sur Windows.
                </p>
                <p>
                  Ta <strong>clé de licence</strong> est juste en dessous, et aussi dans l&apos;e-mail de confirmation de ta commande.
                </p>
              </>,
              <>
                <p>
                  Go to <Link href="/compte/plugins" className="font-medium underline">My account &gt; My plugins</Link> and click{" "}
                  <strong>Mac</strong> or <strong>Windows</strong>: you get the plugin installer in a <strong>.zip</strong> file (some
                  browsers block installers downloaded directly).
                </p>
                <p>
                  Double-click the <strong>.zip</strong> to unzip it (on Windows: right-click &gt; <strong>Extract All</strong>). You
                  get the installer: a <strong>.pkg</strong> file on Mac, <strong>.exe</strong> on Windows.
                </p>
                <p>
                  Your <strong>licence key</strong> is just below, and also in your order confirmation email.
                </p>
              </>,
            )}
          </Step>

          <Step id="installer" n={2} title={L("Installer", "Install")}>
            <p>
              {L(
                "Double-clique sur l'installateur et laisse-toi guider : il place le plugin au bon endroit tout seul. Tu n'as aucun fichier à déplacer.",
                "Double-click the installer and follow the steps: it puts the plugin in the right place by itself. No files to move.",
              )}
            </p>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Platform title="Mac" Icon={Apple}>
                {L(
                  <>
                    <p>
                      Les plugins Swell ne sont pas encore validés par Apple : la première fois, macOS refuse d&apos;ouvrir
                      l&apos;installateur. C&apos;est normal :
                    </p>
                    <ol className="list-decimal space-y-1 pl-5">
                      <li>clique sur <strong>OK</strong> dans le message de macOS ;</li>
                      <li>
                        ouvre <strong>Réglages Système &gt; Confidentialité et sécurité</strong> et descends tout en bas ;
                      </li>
                      <li>
                        clique sur <strong>Ouvrir quand même</strong> à côté du nom de l&apos;installateur, puis tape ton mot de passe
                        Mac.
                      </li>
                    </ol>
                    <p className="text-muted">
                      L&apos;installateur pose le VST3 (FL Studio, Ableton…), l&apos;Audio Unit (Logic Pro, GarageBand) et,
                      pour les instruments, l&apos;application autonome. Tu peux décocher ce dont tu n&apos;as pas besoin.
                    </p>
                  </>,
                  <>
                    <p>
                      Swell plugins aren&apos;t notarised by Apple yet: the first time, macOS refuses to open the installer.
                      That&apos;s normal:
                    </p>
                    <ol className="list-decimal space-y-1 pl-5">
                      <li>click <strong>OK</strong> in the macOS message;</li>
                      <li>
                        open <strong>System Settings &gt; Privacy &amp; Security</strong> and scroll right to the bottom;
                      </li>
                      <li>
                        click <strong>Open Anyway</strong> next to the installer&apos;s name, then type your Mac password.
                      </li>
                    </ol>
                    <p className="text-muted">
                      The installer adds the VST3 (FL Studio, Ableton…), the Audio Unit (Logic Pro, GarageBand) and, for the
                      instruments, the standalone app. You can untick what you don&apos;t need.
                    </p>
                  </>,
                )}
              </Platform>
              <Platform title="Windows" Icon={WindowsIcon}>
                {L(
                  <>
                    <p>
                      Si Windows affiche <strong>« Windows a protégé votre ordinateur »</strong> : clique sur{" "}
                      <strong>Informations complémentaires</strong>, puis <strong>Exécuter quand même</strong>. Accepte ensuite la
                      demande d&apos;autorisation.
                    </p>
                    <p className="text-muted">
                      Le plugin VST3 va dans C:\Program Files\Common Files\VST3, et, pour les instruments, l&apos;application
                      autonome dans le menu Démarrer (dossier Swell Audio).
                    </p>
                    <p className="text-muted">Pour le désinstaller : Paramètres &gt; Applications, cherche le nom du plugin.</p>
                  </>,
                  <>
                    <p>
                      If Windows shows <strong>“Windows protected your PC”</strong>: click <strong>More info</strong>, then{" "}
                      <strong>Run anyway</strong>. Then accept the permission prompt.
                    </p>
                    <p className="text-muted">
                      The VST3 plugin goes into C:\Program Files\Common Files\VST3, and, for the instruments, the standalone app into
                      the Start menu (Swell Audio folder).
                    </p>
                    <p className="text-muted">To uninstall it: Settings &gt; Apps, search for the plugin&apos;s name.</p>
                  </>,
                )}
              </Platform>
            </div>
          </Step>

          <Step id="daw" n={3} title={L("Le faire apparaître dans ton logiciel", "Get it showing up in your DAW")}>
            <p>
              {L(
                "Ferme et rouvre ton logiciel, puis lance une recherche des plugins si le nouveau n'apparaît pas :",
                "Close and reopen your DAW, then run a plugin scan if the new one doesn't show up:",
              )}
            </p>
            <ul className="space-y-2">
              <li className="rounded-lg bg-white/[0.03] px-3 py-2">
                <strong>FL Studio</strong> : Options &gt; Manage plugins &gt; <em>Find installed plugins</em>.
              </li>
              <li className="rounded-lg bg-white/[0.03] px-3 py-2">
                {L(
                  <>
                    <strong>Ableton Live</strong> : Réglages &gt; Plug-ins, active <em>Use VST3 Plug-in System Folders</em>, puis{" "}
                    <em>Rescan</em>.
                  </>,
                  <>
                    <strong>Ableton Live</strong>: Settings &gt; Plug-ins, turn on <em>Use VST3 Plug-in System Folders</em>, then{" "}
                    <em>Rescan</em>.
                  </>,
                )}
              </li>
              <li className="rounded-lg bg-white/[0.03] px-3 py-2">
                {L(
                  <>
                    <strong>Logic Pro</strong> : le plugin est vérifié tout seul au lancement. S&apos;il est marqué en échec : Logic Pro
                    &gt; Réglages &gt; Gestionnaire de modules, sélectionne-le et clique sur <em>Réinitialiser et réanalyser</em>.
                  </>,
                  <>
                    <strong>Logic Pro</strong>: the plugin is validated automatically at launch. If it&apos;s marked as failed: Logic
                    Pro &gt; Settings &gt; Plug-in Manager, select it and click <em>Reset &amp; Rescan Selection</em>.
                  </>,
                )}
              </li>
            </ul>
            <p className="text-muted">
              {L(
                "Les plugins d'instrument (Log Drums, The Percussionist…) se chargent comme instrument, pas comme effet.",
                "Instrument plugins (Log Drums, The Percussionist…) load as instruments, not effects.",
              )}
            </p>
          </Step>

          <Step id="activer" n={4} title={L("Activer ta clé de licence", "Activate your licence key")}>
            <p>
              {L(
                <>
                  Au premier lancement, le plugin affiche un écran <strong>Activation</strong>. Colle ta clé (elle ressemble à{" "}
                </>,
                <>
                  On first launch, the plugin shows an <strong>Activation</strong> screen. Paste your key (it looks like{" "}
                </>,
              )}
              <code className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-sm">SWELL-XXXXX-XXXXX-XXXXX-XXXXX</code>
              {L(
                <>
                  ), puis clique sur <strong>Activer</strong>.
                </>,
                <>
                  ), then click <strong>Activate</strong>.
                </>,
              )}
            </p>
            <ul className="list-disc space-y-1 pl-5">
              <li>
                {L(
                  "Internet est nécessaire uniquement à ce moment-là. Ensuite, le plugin marche hors ligne.",
                  "You only need the internet at that moment. After that, the plugin works offline.",
                )}
              </li>
              <li>
                {L(
                  "Une fois activé, « Licence : ton nom » s'affiche en bas du plugin.",
                  "Once activated, “Licence: your name” shows at the bottom of the plugin.",
                )}
              </li>
              <li>
                {L(
                  "Si Ctrl+V ou Cmd+V ne marche pas : clic droit dans le champ, puis Coller.",
                  "If Ctrl+V or Cmd+V doesn't work: right-click in the field, then Paste.",
                )}
              </li>
            </ul>
            <div className="rounded-xl border border-white/5 bg-background/40 p-4 text-sm">
              <p className="font-semibold">{L("Essai gratuit", "Free trial")}</p>
              <p className="mt-1 text-foreground/85">
                {L(
                  <>
                    Lance l&apos;essai depuis la page du plugin dans la <Link href="/boutique" className="underline">boutique</Link>{" "}
                    (un compte gratuit suffit) et colle ta clé d&apos;essai de la même façon. À la fin de l&apos;essai, le son se coupe.
                    Si tu achètes le plugin, la même clé devient définitive : clique simplement sur Activer.
                  </>,
                  <>
                    Start the trial from the plugin&apos;s page in the <Link href="/boutique" className="underline">shop</Link> (a free
                    account is enough) and paste your trial key the same way. When the trial ends, the sound cuts out. If you buy the
                    plugin, the same key becomes permanent: simply click Activate.
                  </>,
                )}
              </p>
            </div>
          </Step>

          <Step id="ordinateurs" n={5} title={L("Changer d'ordinateur", "Switch computers")}>
            <p>
              {L(
                <>
                  Une licence s&apos;active sur <strong>3 ordinateurs</strong>. Pour libérer une place :
                </>,
                <>
                  A licence activates on <strong>3 computers</strong>. To free up a slot:
                </>,
              )}
            </p>
            <ul className="list-disc space-y-1 pl-5">
              <li>
                {L(
                  <>
                    dans le plugin, clique sur « Licence : ton nom » en bas, puis <em>Désactiver sur cet ordinateur</em> ;
                  </>,
                  <>
                    in the plugin, click “Licence: your name” at the bottom, then <em>Deactivate on this computer</em>;
                  </>,
                )}
              </li>
              <li>
                {L(
                  <>ou, si tu n&apos;as plus l&apos;ancien ordinateur, retire-le depuis </>,
                  <>or, if you no longer have the old computer, remove it from </>,
                )}
                {myPlugins}.
              </li>
            </ul>
          </Step>

          <section id="problemes" className="scroll-mt-24 pt-6">
            <h2 className="text-xl font-semibold tracking-tight">{L("Un souci ?", "Having trouble?")}</h2>
            <div className="mt-4 divide-y divide-white/5 rounded-2xl border border-white/5 bg-surface">
              {faq.map((item) => (
                <details key={item.q} className="group px-5 py-4 sm:px-6">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-medium [&::-webkit-details-marker]:hidden">
                    {item.q}
                    <Plus size={18} className="shrink-0 text-muted transition-transform group-open:rotate-45" />
                  </summary>
                  <div className="mt-3 text-sm leading-relaxed text-muted">{item.a}</div>
                </details>
              ))}
            </div>
            <p className="mt-6 text-sm text-muted">
              {L("Toujours bloqué ? Écris à", "Still stuck? Email")}{" "}
              <a href={`mailto:${legal.email}`} className="text-foreground underline">
                {legal.email}
              </a>{" "}
              {L(
                "avec le nom du plugin, ton système (Mac ou Windows) et ton logiciel de musique.",
                "with the plugin name, your system (Mac or Windows) and your DAW.",
              )}
            </p>
          </section>
        </div>
      </main>
      <Footer />
    </>
  );
}
