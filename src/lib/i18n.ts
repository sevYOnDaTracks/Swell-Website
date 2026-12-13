// Langue et devise du visiteur (sans dépendance serveur : lu aussi dans le navigateur).
//
// Deux langues : français (par défaut) et anglais. Trois devises d'affichage : euro, livre, franc CFA.
// Le premier passage devine les deux à partir du navigateur (src/proxy.ts) ; le visiteur peut ensuite
// choisir dans le pied de page (PrefsSwitcher), et son choix l'emporte toujours.
//
// Dans le code :
//  - composant serveur async : const t = await getT();  t("Bonjour", "Hello")
//  - composant client        : const t = useT();
//  - texte JSX n'importe où  : <T fr="Bonjour" en="Hello" />
//  - prix n'importe où       : <Money cents={...} />  (converti dans la devise du visiteur)

export type Lang = "fr" | "en";
export type Currency = "EUR" | "GBP" | "XOF";

export const LANGS: Lang[] = ["fr", "en"];
export const CURRENCIES: Currency[] = ["EUR", "GBP", "XOF"];

export const LANG_COOKIE = "swell_lang";
export const CURRENCY_COOKIE = "swell_cur";
// Posé quand le visiteur choisit lui-même : la détection automatique ne touche plus à ses réglages.
export const CHOSEN_COOKIE = "swell_prefs";
export const PREFS_MAX_AGE = 60 * 60 * 24 * 365;

export const isLang = (v: unknown): v is Lang => v === "fr" || v === "en";
export const isCurrency = (v: unknown): v is Currency => v === "EUR" || v === "GBP" || v === "XOF";

export type Translator = (fr: string, en: string) => string;
export const makeT = (lang: Lang): Translator => (fr, en) => (lang === "en" ? en : fr);

// Pays où le site reste en français (Europe, Afrique francophone, Haïti...).
const FRENCH_COUNTRIES = new Set([
  "FR", "BE", "CH", "LU", "MC", "RE", "GP", "MQ", "GF", "YT", "PM", "NC", "PF", "WF", "BL", "MF",
  "CI", "SN", "ML", "BF", "NE", "TG", "BJ", "GN", "CM", "GA", "CG", "CD", "CF", "TD", "MG", "DJ", "KM", "BI", "RW",
  "MA", "DZ", "TN", "MR", "HT",
]);

// Zone franc CFA d'Afrique de l'Ouest (UEMOA) et d'Afrique centrale (CEMAC) : même parité avec l'euro.
const CFA_COUNTRIES = new Set(["CI", "SN", "ML", "BF", "NE", "TG", "BJ", "GW", "CM", "GA", "CG", "CF", "TD", "GQ"]);

// Fuseaux horaires des pays CFA (lus dans le navigateur pour corriger la première détection).
const CFA_TIMEZONES = new Set([
  "Africa/Abidjan", "Africa/Dakar", "Africa/Bamako", "Africa/Ouagadougou", "Africa/Niamey", "Africa/Lome",
  "Africa/Porto-Novo", "Africa/Bissau", "Africa/Douala", "Africa/Libreville", "Africa/Brazzaville",
  "Africa/Bangui", "Africa/Ndjamena", "Africa/Malabo",
]);

const BOT = /bot|crawl|spider|slurp|facebookexternalhit|embedly|preview|lighthouse/i;

/**
 * Première détection, à partir des en-têtes de la requête.
 * Les robots (Google...) et les navigateurs sans langue restent en français et en euros :
 * le référencement français du site ne change pas.
 */
export function detectPrefs(h: { acceptLanguage?: string | null; userAgent?: string | null; country?: string | null }): {
  lang: Lang;
  currency: Currency;
} {
  const accept = (h.acceptLanguage ?? "").trim();
  // « * » (Swell Audio Desktop avant 0.2.5, outils en ligne de commande) ne dit aucune langue : français.
  if (!accept || accept.startsWith("*") || BOT.test(h.userAgent ?? "")) return { lang: "fr", currency: "EUR" };

  // Langue préférée (première de la liste) et pays : en-tête pays du serveur s'il existe, sinon la région (en-GB → GB).
  const first = accept.split(",")[0].trim().split(";")[0];
  const [primary, region] = first.split(/[-_]/);
  const country = (h.country || region || accept.match(/[a-z]{2,3}[-_]([A-Z]{2})\b/i)?.[1] || "").toUpperCase();

  const lang: Lang = primary.toLowerCase() === "fr" || FRENCH_COUNTRIES.has(country) ? "fr" : "en";
  const currency: Currency = country === "GB" || country === "GG" || country === "JE" || country === "IM" ? "GBP" : CFA_COUNTRIES.has(country) ? "XOF" : "EUR";
  return { lang, currency };
}

/** Devise suggérée par le fuseau horaire du navigateur, ou null s'il ne dit rien de net. */
export function currencyForTimezone(tz: string): Currency | null {
  if (tz === "Europe/London" || tz === "Europe/Guernsey" || tz === "Europe/Jersey" || tz === "Europe/Isle_of_Man") return "GBP";
  if (CFA_TIMEZONES.has(tz)) return "XOF";
  return null;
}
