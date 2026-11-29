// Prix dans la devise du visiteur (sans dépendance serveur : lu aussi dans le navigateur).
//
// Les prix sont saisis et gardés en euros (centimes). Ils sont convertis à l'affichage :
//  - franc CFA : taux fixe 655,957, arrondi aux 5 FCFA supérieurs (comme avant) ;
//  - livre     : taux réglé dans l'admin (Admin → Commandes), prix rond en ,99 le plus proche (24,65 £ → 24,99 £ ; 16,15 £ → 15,99 £).
// Le montant payé est calculé ligne par ligne, avec la même règle : le total affiché au client
// est toujours la somme des prix qu'il a vus, et c'est ce montant qui est gardé sur la commande.

import type { Currency, Lang } from "./i18n";
import { EUR_TO_XOF } from "./payments";

export type Rates = { gbpPerEur: number };
export const DEFAULT_RATES: Rates = { gbpPerEur: 0.85 };

export type MoneyPrefs = { lang: Lang; currency: Currency; rates: Rates };

/** Prix d'un article dans la devise, en unités mineures (centimes, pence, ou FCFA entiers). */
export function priceIn(cents: number, currency: Currency, rates: Rates): number {
  if (cents <= 0) return 0;
  if (currency === "XOF") return Math.ceil(((cents / 100) * EUR_TO_XOF) / 5) * 5;
  if (currency === "GBP") return Math.max(99, Math.round((cents * rates.gbpPerEur) / 100) * 100 - 1);
  return cents;
}

/** Montant sans prix rond (remise d'un code promo), en unités mineures. */
export function amountIn(cents: number, currency: Currency, rates: Rates): number {
  if (cents <= 0) return 0;
  if (currency === "XOF") return Math.round(((cents / 100) * EUR_TO_XOF) / 5) * 5;
  if (currency === "GBP") return Math.round(cents * rates.gbpPerEur);
  return cents;
}

/** Remise d'un code promo dans la devise, à partir du sous-total déjà converti. */
export function discountIn(
  promo: { kind: string; value: number; discountCents: number } | null | undefined,
  subtotalMinor: number,
  currency: Currency,
  rates: Rates,
) {
  if (!promo || promo.discountCents <= 0) return 0;
  const raw = promo.kind === "percent" ? Math.round((subtotalMinor * promo.value) / 100) : amountIn(promo.discountCents, currency, rates);
  const step = currency === "XOF" ? 5 : 1;
  return Math.min(subtotalMinor, Math.round(raw / step) * step);
}

/** Sous-total, remise et total d'un panier dans la devise. */
export function totalsIn(
  lineCents: number[],
  promo: { kind: string; value: number; discountCents: number } | null | undefined,
  currency: Currency,
  rates: Rates,
) {
  const subtotal = lineCents.reduce((sum, c) => sum + priceIn(c, currency, rates), 0);
  const discount = discountIn(promo, subtotal, currency, rates);
  return { subtotal, discount, total: subtotal - discount };
}

const LOCALES: Record<Lang, string> = { fr: "fr-FR", en: "en-GB" };

/** Montant déjà converti (unités mineures) mis en forme : « 29,99 € », « £24.99 », « 19 675 FCFA ». */
export function formatMinor(minor: number, currency: Currency, lang: Lang, opts: { short?: boolean } = {}) {
  if (currency === "XOF") return `${new Intl.NumberFormat(LOCALES[lang]).format(minor)} FCFA`;
  const whole = opts.short && minor % 100 === 0;
  return new Intl.NumberFormat(LOCALES[lang], {
    style: "currency",
    currency,
    // « 24,99 £ » plutôt que « 24,99 £GB » en français.
    currencyDisplay: "narrowSymbol",
    minimumFractionDigits: whole ? 0 : 2,
    maximumFractionDigits: whole ? 0 : 2,
  }).format(minor / 100);
}

/** Prix en euros (centimes) affiché dans la devise du visiteur. 0 → « Gratuit » / « Free ». */
export function formatMoney(cents: number, prefs: MoneyPrefs, opts: { short?: boolean; zero?: "free" | "amount" } = {}) {
  if (cents === 0 && opts.zero !== "amount") return prefs.lang === "en" ? "Free" : "Gratuit";
  return formatMinor(priceIn(cents, prefs.currency, prefs.rates), prefs.currency, prefs.lang, opts);
}

/** Devise réellement payée selon le moyen de paiement choisi et la devise affichée. */
export function payCurrency(method: string, display: Currency): Currency {
  if (method === "wave" || method === "orange_money") return "XOF";
  // PayPal accepte la livre ; il n'accepte pas le franc CFA.
  if (method === "paypal") return display === "GBP" ? "GBP" : "EUR";
  // Wero et virement : comptes bancaires en euros.
  return "EUR";
}

/** Devise et montant payés d'une commande (unités mineures). Anciennes commandes, sans devise : euros, ou FCFA en mobile money. */
export function orderAmount(order: { totalCents: number; method?: string | null; currency?: string | null; payAmount?: number | null }) {
  if (order.currency && order.payAmount != null) return { currency: order.currency as Currency, minor: order.payAmount };
  if (order.method === "wave" || order.method === "orange_money") return { currency: "XOF" as Currency, minor: priceIn(order.totalCents, "XOF", DEFAULT_RATES) };
  return { currency: "EUR" as Currency, minor: order.totalCents };
}

/** Montant payé d'une commande, mis en forme dans sa devise : « £24.99 », « 19 675 FCFA ». */
export function formatOrderAmount(order: { totalCents: number; method?: string | null; currency?: string | null; payAmount?: number | null }, lang: Lang) {
  const { currency, minor } = orderAmount(order);
  return formatMinor(minor, currency, lang);
}
