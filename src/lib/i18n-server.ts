import "server-only";
import { eq } from "drizzle-orm";
import { cookies, headers } from "next/headers";
import { cache } from "react";
import { db } from "@/db";
import { setting } from "@/db/schema";
import { CURRENCY_COOKIE, detectPrefs, isCurrency, isLang, LANG_COOKIE, makeT, type Currency, type Lang } from "./i18n";
import { DEFAULT_RATES, type MoneyPrefs, type Rates } from "./money";

const RATES_KEY = "currency_rates";

/** Taux de change réglés dans l'admin (livre pour 1 euro). */
export async function getRates(): Promise<Rates> {
  const [row] = await db.select({ value: setting.value }).from(setting).where(eq(setting.key, RATES_KEY));
  if (!row) return DEFAULT_RATES;
  try {
    const parsed = JSON.parse(row.value);
    const gbp = Number(parsed.gbpPerEur);
    return { gbpPerEur: Number.isFinite(gbp) && gbp > 0.3 && gbp < 3 ? gbp : DEFAULT_RATES.gbpPerEur };
  } catch {
    return DEFAULT_RATES;
  }
}

export async function saveRates(rates: Rates) {
  const json = JSON.stringify(rates);
  await db.insert(setting).values({ key: RATES_KEY, value: json }).onConflictDoUpdate({ target: setting.key, set: { value: json } });
}

/**
 * Langue, devise et taux de la requête en cours.
 * Cookies posés par src/proxy.ts (ou par le choix du visiteur) ; à la toute première requête,
 * les cookies ne sont pas encore là : on refait la même détection à partir des en-têtes.
 */
export const getPrefs = cache(async (): Promise<MoneyPrefs> => {
  const [jar, h, rates] = await Promise.all([cookies(), headers(), getRates()]);
  const guess = detectPrefs({
    acceptLanguage: h.get("accept-language"),
    userAgent: h.get("user-agent"),
    country: h.get("cf-ipcountry") ?? h.get("x-country-code"),
  });
  const lang = jar.get(LANG_COOKIE)?.value;
  const currency = jar.get(CURRENCY_COOKIE)?.value;
  return {
    lang: isLang(lang) ? lang : guess.lang,
    currency: isCurrency(currency) ? currency : guess.currency,
    rates,
  };
});

export async function getLang(): Promise<Lang> {
  return (await getPrefs()).lang;
}

export async function getCurrency(): Promise<Currency> {
  return (await getPrefs()).currency;
}

/** Traduction côté serveur : t("Bonjour", "Hello"). */
export async function getT() {
  return makeT(await getLang());
}
