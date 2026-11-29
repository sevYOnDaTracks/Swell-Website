import "server-only";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { user } from "@/db/schema";
import { getPrefs } from "./i18n-server";
import { payCurrency, totalsIn } from "./money";

/**
 * Devise, montant à payer et langue d'une nouvelle commande, calculés sur le serveur avec les mêmes
 * règles que l'affichage (src/lib/money.ts) : le client paie exactement le total qu'il a vu.
 * Garde aussi la langue du client pour les emails envoyés plus tard (rappels...).
 */
export async function orderPayment(
  userId: string,
  method: string,
  lineCents: number[],
  promo: { kind: string; value: number; discountCents: number } | null | undefined,
) {
  const prefs = await getPrefs();
  const currency = payCurrency(method, prefs.currency);
  const { total } = totalsIn(lineCents, promo, currency, prefs.rates);
  await db.update(user).set({ lang: prefs.lang }).where(eq(user.id, userId));
  return { currency, payAmount: total, lang: prefs.lang };
}
