"use client";

import { createContext, useContext, useEffect, useMemo } from "react";
import { useRouter } from "next/navigation";
import {
  CHOSEN_COOKIE,
  CURRENCY_COOKIE,
  currencyForTimezone,
  LANG_COOKIE,
  makeT,
  PREFS_MAX_AGE,
  type Currency,
  type Lang,
} from "@/lib/i18n";
import { DEFAULT_RATES, formatMinor, formatMoney, priceIn, type MoneyPrefs } from "@/lib/money";

const PrefsContext = createContext<MoneyPrefs>({ lang: "fr", currency: "EUR", rates: DEFAULT_RATES });

export function setPrefCookie(name: string, value: string) {
  const domain = location.hostname.endsWith("swell-audio.fr") ? "; domain=swell-audio.fr" : "";
  document.cookie = `${name}=${value}; path=/; max-age=${PREFS_MAX_AGE}; samesite=lax${domain}`;
}

const hasCookie = (name: string) => document.cookie.split("; ").some((c) => c.startsWith(`${name}=`));

/** Fournit la langue et la devise à tous les composants clients (lues sur le serveur, voir src/lib/i18n-server.ts). */
export function PrefsProvider({ value, children }: { value: MoneyPrefs; children: React.ReactNode }) {
  const router = useRouter();

  useEffect(() => {
    document.documentElement.lang = value.lang;
  }, [value.lang]);

  // Le fuseau horaire du navigateur est plus sûr que sa langue pour la devise (un Anglais
  // peut avoir un navigateur en « en-US ») : on corrige une fois, tant que le visiteur n'a rien choisi.
  useEffect(() => {
    if (hasCookie(CHOSEN_COOKIE)) return;
    let tz = "";
    try {
      tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    } catch {
      return;
    }
    const cur = currencyForTimezone(tz);
    if (cur && cur !== value.currency) {
      setPrefCookie(CURRENCY_COOKIE, cur);
      setPrefCookie(CHOSEN_COOKIE, "tz");
      router.refresh();
    } else {
      setPrefCookie(CHOSEN_COOKIE, "tz");
    }
  }, [value.currency, router]);

  return <PrefsContext.Provider value={value}>{children}</PrefsContext.Provider>;
}

export const usePrefs = () => useContext(PrefsContext);
export const useLang = () => useContext(PrefsContext).lang;

/** Traduction côté client : const t = useT(); t("Bonjour", "Hello"). */
export function useT() {
  const lang = useLang();
  return useMemo(() => makeT(lang), [lang]);
}

/** Mise en forme des prix côté client, dans la devise du visiteur. */
export function useMoney() {
  const prefs = usePrefs();
  return useMemo(
    () => ({
      ...prefs,
      /** Prix en euros (centimes) converti et mis en forme ; 0 → Gratuit / Free. */
      format: (cents: number, opts?: { short?: boolean; zero?: "free" | "amount" }) => formatMoney(cents, prefs, opts),
      /** Prix converti, en unités mineures de la devise. */
      convert: (cents: number) => priceIn(cents, prefs.currency, prefs.rates),
      /** Montant déjà converti (unités mineures) mis en forme. */
      formatMinor: (minor: number, currency: Currency = prefs.currency) => formatMinor(minor, currency, prefs.lang),
    }),
    [prefs],
  );
}

/** Texte traduit, utilisable dans un composant serveur comme client : <T fr="Bonjour" en="Hello" />. */
export function T({ fr, en }: { fr: React.ReactNode; en: React.ReactNode }) {
  return <>{useLang() === "en" ? en : fr}</>;
}

/** Prix en euros (centimes) affiché dans la devise du visiteur. */
export function Money({ cents, short, zero }: { cents: number; short?: boolean; zero?: "free" | "amount" }) {
  return <>{formatMoney(cents, usePrefs(), { short, zero })}</>;
}

export type { Lang, Currency };
