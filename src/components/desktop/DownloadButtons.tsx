"use client";

import { useSyncExternalStore } from "react";
import Link from "next/link";
import { Download, ShieldQuestion } from "lucide-react";
import { useT } from "@/components/i18n/Prefs";
import { AppleLogo, WindowsLogo } from "./OsLogos";

type Links = { macArm: string; macIntel: string; windows: string };
type Os = "mac" | "windows" | null;

const noop = () => () => {};
function detectOs(): Os {
  const ua = navigator.userAgent;
  return /Mac/i.test(ua) && !/iPhone|iPad/i.test(ua) ? "mac" : /Windows/i.test(ua) ? "windows" : null;
}

/** Boutons de téléchargement de l'app, celui du système du visiteur en premier. */
export function DownloadButtons({ links, version, align = "center" }: { links: Links; version: string | null; align?: "center" | "start" }) {
  const t = useT();
  // Système du visiteur, lu après l'hydratation (null côté serveur : Mac en premier par défaut).
  const os = useSyncExternalStore(noop, detectOs, () => null);

  const primary = "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-primary px-5 py-3.5 text-[15px] font-semibold text-black transition-colors hover:bg-neutral-200";
  const ghost = "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-white/15 px-5 py-3.5 text-[15px] font-medium transition-colors hover:bg-white/5";

  const mac = (
    <div key="mac" className={align === "start" ? "contents" : "flex flex-col gap-2 sm:flex-row"}>
      <a href={links.macArm} className={os === "windows" ? ghost : primary} download>
        <AppleLogo size={17} className="-mt-0.5" /> Mac Apple Silicon
      </a>
      <a href={links.macIntel} className={ghost} download>
        <AppleLogo size={17} className="-mt-0.5" /> Mac Intel (x86)
      </a>
    </div>
  );
  const windows = (
    <a key="win" href={links.windows} className={os === "windows" ? primary : ghost} download>
      <WindowsLogo size={15} /> Windows 10 / 11 (x64)
    </a>
  );

  return (
    <div className={`flex flex-col items-center gap-3 ${align === "start" ? "lg:items-start" : ""}`}>
      <div className={align === "start" ? "flex flex-wrap justify-center gap-2 lg:justify-start" : "flex flex-col items-center gap-2 lg:flex-row"}>{os === "windows" ? [windows, mac] : [mac, windows]}</div>
      <p className="flex items-center gap-1.5 text-xs text-muted">
        <Download size={13} />
        {t("Gratuit", "Free")}
        {version ? ` · version ${version}` : ""} · {t("environ 120 Mo", "about 120 MB")}
        {os !== "windows" && t(" · ton Mac : menu Pomme > À propos de ce Mac (« Puce Apple » ou « Intel »)", " · your Mac: Apple menu > About This Mac (“Apple chip” or “Intel”)")}
      </p>
      <Link href="/app#premiere-ouverture" className="flex items-center gap-1.5 text-xs text-foreground/70 underline-offset-4 hover:text-foreground hover:underline">
        <ShieldQuestion size={13} />
        {os === "windows"
          ? t("Edge ou Windows bloque le fichier ? La marche à suivre", "Edge or Windows blocks the file? Here's what to do")
          : os === "mac"
            ? t("macOS refuse d'ouvrir l'app ? La marche à suivre", "macOS won't open the app? Here's what to do")
            : t("Bloqué au téléchargement ou à l'ouverture ? La marche à suivre", "Blocked when downloading or opening? Here's what to do")}
      </Link>
    </div>
  );
}
