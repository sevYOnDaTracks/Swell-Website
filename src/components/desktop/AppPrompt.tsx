"use client";

import Image from "next/image";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Check, X } from "lucide-react";
import { appPromptState } from "@/app/actions/desktop";
import { AppDownloadCta } from "@/components/home/AppDownloadCta";
import { useT } from "@/components/i18n/Prefs";
import { authClient } from "@/lib/auth-client";
import { DESKTOP_DOWNLOADS } from "@/lib/desktop-links";

// Une fois par connexion (chaque connexion ouvre une nouvelle session) ; « J'ai déjà l'app » : plus jamais sur ce navigateur.
const seenKey = (sessionId: string) => `swell-app-vue-${sessionId}`;
const haveKey = (userId: string) => `swell-app-installee-${userId}`;
// Pages où la fenêtre gênerait : la page de l'app elle-même, la connexion de l'app, l'admin, la connexion au site.
const SKIP = ["/app", "/desktop", "/admin", "/connexion", "/inscription", "/mot-de-passe-oublie", "/reinitialiser"];

function stored(key: string) {
  try {
    return localStorage.getItem(key) !== null;
  } catch {
    return false;
  }
}
function store(key: string) {
  try {
    localStorage.setItem(key, "1");
  } catch {
    // Stockage indisponible : la fenêtre reste fermée jusqu'au prochain chargement.
  }
}

/**
 * Fenêtre affichée à la connexion aux clients qui n'ont pas encore Swell Audio Desktop :
 * beaucoup ne savent pas que l'app installe les plugins à leur place.
 */
export function AppPrompt() {
  // La session côté client sert seulement à savoir quand revérifier (connexion, changement de compte) ;
  // le serveur dit qui est connecté et s'il a l'app.
  const { data } = authClient.useSession();
  const pathname = usePathname();
  const t = useT();
  const [prompt, setPrompt] = useState<{ sessionId: string; userId: string; firstName: string | null } | null>(null);

  const signedIn = data?.user?.id ?? null;
  const skipped = SKIP.some((p) => pathname === p || pathname.startsWith(`${p}/`));

  useEffect(() => {
    if (!signedIn || skipped) return;
    let live = true;
    appPromptState().then(
      (state) => {
        if (live && state && !stored(seenKey(state.sessionId)) && !stored(haveKey(state.userId))) setPrompt(state);
      },
      () => {},
    );
    return () => {
      live = false;
    };
  }, [signedIn, skipped]);

  useEffect(() => {
    if (!prompt) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      store(seenKey(prompt.sessionId));
      setPrompt(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [prompt]);

  if (!prompt || skipped) return null;
  const { sessionId, userId, firstName: first } = prompt;

  function close() {
    store(seenKey(sessionId));
    setPrompt(null);
  }
  function alreadyHave() {
    store(haveKey(userId));
    close();
  }

  const points = [
    t("Tes plugins s'installent en un clic, en VST3 et AU, au bon endroit.", "Your plugins install in one click, VST3 and AU, in the right place."),
    t("Les mises à jour arrivent toutes seules.", "Updates arrive on their own."),
    t("Tes licences et tes banques de sons au même endroit.", "Your licences and sound libraries in one place."),
  ];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="app-prompt-title"
      onClick={(e) => e.target === e.currentTarget && close()}
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
    >
      <div className="relative w-full max-w-md rounded-2xl border border-white/10 bg-surface p-6 shadow-2xl sm:p-7">
        <button type="button" onClick={close} aria-label={t("Fermer", "Close")} className="absolute top-4 right-4 rounded-md p-1.5 text-muted transition-colors hover:bg-white/10 hover:text-foreground">
          <X size={18} />
        </button>
        <Image src="/swell-mark.png" alt="" width={40} height={40} />
        <h2 id="app-prompt-title" className="mt-4 text-xl font-semibold tracking-tight">
          {first ? t(`${first}, installe tes plugins avec l'app Swell Audio`, `${first}, install your plugins with the Swell Audio app`) : t("Installe tes plugins avec l'app Swell Audio", "Install your plugins with the Swell Audio app")}
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-foreground/85">
          {t(
            "C'est le plus simple : tu te connectes une fois dans l'app, et elle s'occupe du reste. Gratuite, pour Mac et Windows.",
            "It's the easiest way: sign in once in the app and it handles the rest. Free, for Mac and Windows.",
          )}
        </p>
        <ul className="mt-4 space-y-2 text-sm">
          {points.map((p) => (
            <li key={p} className="flex gap-2.5">
              <Check size={16} className="mt-0.5 shrink-0" />
              {p}
            </li>
          ))}
        </ul>
        <div className="mt-6">
          <AppDownloadCta links={DESKTOP_DOWNLOADS} />
        </div>
        <div className="mt-5 flex items-center justify-between gap-3 border-t border-white/10 pt-4 text-sm">
          <button type="button" onClick={close} className="text-muted underline-offset-4 hover:text-foreground hover:underline">
            {t("Plus tard", "Later")}
          </button>
          <button type="button" onClick={alreadyHave} className="text-muted underline-offset-4 hover:text-foreground hover:underline">
            {t("J'ai déjà l'app", "I already have the app")}
          </button>
        </div>
      </div>
    </div>
  );
}
