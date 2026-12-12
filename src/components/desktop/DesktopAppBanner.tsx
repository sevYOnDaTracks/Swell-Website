import Link from "next/link";
import { MonitorDown } from "lucide-react";
import type { Lang } from "@/lib/i18n";

/** Mise en avant de Swell Audio Desktop (espace client, guide d'installation). */
export function DesktopAppBanner({ lang }: { lang: Lang }) {
  const L = (fr: string, en: string) => (lang === "en" ? en : fr);
  return (
    <div className="flex flex-wrap items-center gap-4 rounded-2xl border border-white/10 bg-surface p-5">
      <MonitorDown size={22} className="shrink-0 text-muted" />
      <div className="min-w-0 flex-1">
        <p className="font-medium">{L("Installe tes plugins en un clic", "Install your plugins in one click")}</p>
        <p className="mt-0.5 text-sm text-muted">
          {L(
            "Avec l'app gratuite Swell Audio Desktop : installation, mises à jour et licences, sur Mac et Windows.",
            "With the free Swell Audio Desktop app: installs, updates and licences, on Mac and Windows.",
          )}
        </p>
      </div>
      <Link href="/app" className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-medium text-black transition-colors hover:bg-neutral-200">
        {L("Télécharger l'app", "Get the app")}
      </Link>
    </div>
  );
}
