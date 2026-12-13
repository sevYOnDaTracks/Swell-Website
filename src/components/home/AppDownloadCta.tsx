"use client";

import Link from "next/link";
import { useState, useSyncExternalStore } from "react";
import { ArrowRight, Check, Copy } from "lucide-react";
import { AppleLogo, WindowsLogo } from "@/components/desktop/OsLogos";
import { useT } from "@/components/i18n/Prefs";

type Links = { macArm: string; macIntel: string; windows: string };
type Os = "mac" | "windows" | "other" | "server";

const noop = () => () => {};
function detectOs(): Os {
  const ua = navigator.userAgent;
  // Un iPad se présente comme un Mac : on le reconnaît à l'écran tactile.
  if (/iPhone|iPad|Android|Mobile/i.test(ua) || (/Mac/i.test(ua) && navigator.maxTouchPoints > 1)) return "other";
  return /Mac/i.test(ua) ? "mac" : /Windows/i.test(ua) ? "windows" : "other";
}

const primary = "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-primary px-5 py-3.5 font-semibold text-black transition-colors hover:bg-neutral-200";
const small = "underline underline-offset-4 hover:text-foreground";

/** Un seul bouton : l'app pour le système du visiteur. Sur téléphone, le lien à copier pour l'ordinateur. */
export function AppDownloadCta({ links }: { links: Links }) {
  const t = useT();
  const os = useSyncExternalStore(noop, detectOs, (): Os => "server");
  const [copied, setCopied] = useState(false);

  async function copy() {
    await navigator.clipboard.writeText(`${location.origin}/app`).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  }

  const more = (
    <Link href="/app" className="inline-flex items-center gap-1.5 text-sm font-medium underline-offset-4 hover:underline">
      {t("Tout savoir sur l'app", "Everything about the app")} <ArrowRight size={15} />
    </Link>
  );

  if (os === "server")
    return (
      <div className="flex flex-col items-start gap-4">
        <Link href="/app" className={primary}>
          {t("Télécharger l'app", "Get the app")}
        </Link>
      </div>
    );

  if (os === "other")
    return (
      <div className="flex flex-col items-start gap-4">
        <p className="text-sm text-muted">{t("L'app s'installe sur ton ordinateur, Mac ou Windows. Envoie-toi le lien :", "The app installs on your computer, Mac or Windows. Send yourself the link:")}</p>
        <button type="button" onClick={copy} className={primary}>
          {copied ? <Check size={17} /> : <Copy size={17} />}
          {copied ? t("Lien copié", "Link copied") : t("Copier le lien", "Copy the link")}
        </button>
        {more}
      </div>
    );

  return (
    <div className="flex flex-col items-start gap-3">
      {os === "mac" ? (
        <a href={links.macArm} className={primary} download>
          <AppleLogo size={17} className="-mt-0.5" /> {t("Télécharger pour Mac", "Download for Mac")}
        </a>
      ) : (
        <a href={links.windows} className={primary} download>
          <WindowsLogo size={15} /> {t("Télécharger pour Windows", "Download for Windows")}
        </a>
      )}
      <p className="text-xs text-muted">
        {os === "mac" ? (
          <>
            {t("Gratuit, pour Mac à puce Apple. Autres versions :", "Free, for Apple silicon Macs. Other versions:")}{" "}
            <a href={links.macIntel} className={small} download>
              Mac Intel
            </a>{" "}
            ·{" "}
            <a href={links.windows} className={small} download>
              Windows
            </a>
          </>
        ) : (
          <>
            {t("Gratuit, Windows 10 et 11. Autres versions :", "Free, Windows 10 and 11. Other versions:")}{" "}
            <a href={links.macArm} className={small} download>
              Mac Apple Silicon
            </a>{" "}
            ·{" "}
            <a href={links.macIntel} className={small} download>
              Mac Intel
            </a>
          </>
        )}
      </p>
      <div className="mt-1">{more}</div>
    </div>
  );
}
