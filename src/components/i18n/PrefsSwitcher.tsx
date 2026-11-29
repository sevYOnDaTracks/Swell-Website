"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { CHOSEN_COOKIE, CURRENCY_COOKIE, LANG_COOKIE, type Currency, type Lang } from "@/lib/i18n";
import { setPrefCookie, usePrefs } from "./Prefs";

const LANG_OPTIONS: { value: Lang; label: string }[] = [
  { value: "fr", label: "Français" },
  { value: "en", label: "English" },
];

const CURRENCY_OPTIONS: { value: Currency; label: string }[] = [
  { value: "EUR", label: "€ EUR" },
  { value: "GBP", label: "£ GBP" },
  { value: "XOF", label: "FCFA" },
];

/** Choix de la langue et de la devise (pied de page). Le choix est gardé un an et l'emporte sur la détection. */
export function PrefsSwitcher({ className = "", showCurrency = true }: { className?: string; showCurrency?: boolean }) {
  const { lang, currency } = usePrefs();
  const router = useRouter();
  const [pending, start] = useTransition();

  function choose(name: string, value: string) {
    setPrefCookie(name, value);
    setPrefCookie(CHOSEN_COOKIE, "1");
    start(() => router.refresh());
  }

  const select =
    "cursor-pointer rounded-md border border-white/10 bg-background/60 px-2 py-1 text-xs text-muted outline-none transition-colors hover:border-white/30 hover:text-foreground focus:border-white/50";

  return (
    <div className={`flex items-center gap-2 ${pending ? "opacity-60" : ""} ${className}`}>
      <label>
        <span className="sr-only">{lang === "en" ? "Language" : "Langue"}</span>
        <select value={lang} onChange={(e) => choose(LANG_COOKIE, e.target.value)} className={select}>
          {LANG_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      </label>
      {showCurrency && (
        <label>
          <span className="sr-only">{lang === "en" ? "Currency" : "Devise"}</span>
          <select value={currency} onChange={(e) => choose(CURRENCY_COOKIE, e.target.value)} className={select}>
            {CURRENCY_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </label>
      )}
    </div>
  );
}
