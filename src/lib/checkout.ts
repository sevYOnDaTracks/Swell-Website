import "server-only";
import { and, count, eq, inArray } from "drizzle-orm";
import { after } from "next/server";
import { db } from "@/db";
import { product, shopOrder, shopOrderItem } from "@/db/schema";
import { recordOrder } from "./analytics";
import type { Lang } from "./i18n";
import { getMassSale } from "./mass-sale";
import { orderPayment } from "./order-currency";
import { sendOrderEmails } from "./order-emails";
import { getPaymentOptions, hasPurchased, newOrderReference } from "./orders";
import type { PayMethod } from "./payments";
import { resolvePromo } from "./promos";
import { withSalePrice } from "./shop-format";

const MAX_PENDING_ORDERS = 5;

export type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

// doneIds : produits à retirer du panier (payants commandés, gratuits ajoutés ou déjà possédés).
// orderId : la commande payante créée (absente si tout était gratuit).
export type CheckoutResult =
  | { ok: true; doneIds: string[]; orderId?: string }
  | { needsAccount: true }
  | { needsVerification: true }
  | { error: string };

/**
 * Crée la commande d'un client à l'adresse confirmée : panier du site (actions/orders.ts) et Swell Audio Desktop.
 * Les gratuits vont tout de suite dans « Mes achats » ; les payants forment une commande en attente de paiement.
 * Les prix sont relus en base, jamais repris du navigateur ou de l'app.
 */
export async function placeOrder(
  user: { id: string; role: string },
  input: { productIds: string[]; waivedWithdrawal: boolean; method: PayMethod; promoCode?: string },
  lang: Lang,
  source: string,
): Promise<CheckoutResult> {
  const { productIds, waivedWithdrawal, method } = input;
  const rawPromoCode = input.promoCode;
  const t = (fr: string, en: string) => (lang === "en" ? en : fr);
  const wanted = [...new Set(productIds.filter((id) => typeof id === "string"))].slice(0, 50);
  if (wanted.length === 0) return { error: t("Ton panier est vide.", "Your cart is empty.") };

  // Prix relus en base, prix barré en cours compris : c'est le prix payé qui est gardé sur la commande.
  const now = Date.now();
  const mass = await getMassSale();
  const rows = (await db.select().from(product).where(and(inArray(product.id, wanted), eq(product.published, true)))).map((p) => withSalePrice(p, now, mass));
  const payable = rows.filter((p) => p.priceCents > 0);

  // Gratuits : ceux déjà possédés sont simplement retirés du panier, ceux sans fichier y restent.
  const freeRows = rows.filter((p) => p.priceCents === 0 && p.downloadFile);
  const owned = new Set<string>();
  for (const p of freeRows) {
    if (await hasPurchased(user.id, p.id)) owned.add(p.id);
  }
  const freeToClaim = freeRows.filter((p) => !owned.has(p.id));
  const freeDoneIds = freeRows.map((p) => p.id);

  if (payable.length === 0) {
    if (freeRows.length === 0) {
      const unavailableFree = rows.find((p) => p.priceCents === 0);
      return {
        error: unavailableFree
          ? t(`${unavailableFree.name} n'est pas encore disponible.`, `${unavailableFree.name} isn't available yet.`)
          : t("Ton panier est vide.", "Your cart is empty."),
      };
    }
    if (freeToClaim.length > 0) db.transaction((tx) => insertFreeOrder(tx, user.id, freeToClaim));
    return { ok: true, doneIds: freeDoneIds };
  }

  if (!waivedWithdrawal) return { error: t("Coche la case pour continuer.", "Tick the box to continue.") };

  const unavailable = payable.find((p) => !p.downloadFile);
  if (unavailable) return { error: t(`${unavailable.name} n'est pas encore disponible : retire-le du panier.`, `${unavailable.name} isn't available yet: remove it from your cart.`) };

  for (const p of payable) {
    if (await hasPurchased(user.id, p.id)) return { error: t(`Tu possèdes déjà ${p.name} : retire-le du panier.`, `You already own ${p.name}: remove it from your cart.`) };
  }

  const [pending] = await db
    .select({ total: count() })
    .from(shopOrder)
    .where(and(eq(shopOrder.userId, user.id), eq(shopOrder.status, "pending")));
  if (pending.total >= MAX_PENDING_ORDERS) return { error: t("Tu as déjà plusieurs commandes en attente : règle-les d'abord.", "You already have several orders waiting for payment: settle those first.") };

  const subtotal = payable.reduce((sum, p) => sum + p.priceCents, 0);
  const promo = rawPromoCode?.trim() ? await resolvePromo(rawPromoCode, subtotal, user.id, lang) : null;
  if (promo && "error" in promo) return { error: promo.error ?? t("Ce code promo n'est pas valable.", "This promo code isn't valid.") };
  const discountCents = promo?.discountCents ?? 0;
  const total = subtotal - discountCents;

  // Une remise de 100 % ne demande aucun paiement : la commande est validée tout de suite.
  const coveredByPromo = total === 0;
  const open = !!getPaymentOptions()[method];
  if (!coveredByPromo && !method) return { error: t("Choisis un moyen de paiement.", "Choose a payment method.") };
  if (!coveredByPromo && !open) return { error: t("Ce moyen de paiement n'est pas encore ouvert.", "This payment method isn't open yet.") };

  const payment = await orderPayment(user.id, method, payable.map((p) => p.priceCents), promo && "code" in promo ? promo : null);
  const orderId = crypto.randomUUID();
  db.transaction((tx) => {
    if (freeToClaim.length > 0) insertFreeOrder(tx, user.id, freeToClaim);
    tx.insert(shopOrder)
      .values({
        id: orderId,
        userId: user.id,
        reference: newOrderReference(),
        method: coveredByPromo ? "free" : method,
        status: coveredByPromo ? "paid" : "pending",
        paidAt: coveredByPromo ? new Date() : null,
        totalCents: total,
        promoCode: promo?.code ?? null,
        discountCents,
        currency: payment.currency,
        payAmount: payment.payAmount,
        lang: payment.lang,
        withdrawalWaivedAt: new Date(),
      })
      .run();
    for (const p of payable) {
      tx.insert(shopOrderItem).values({ orderId, productId: p.id, name: p.name, priceCents: p.priceCents }).run();
    }
  });

  await recordOrder(user.role, source);
  after(() => sendOrderEmails(orderId, coveredByPromo ? "paid" : "created"));
  return { ok: true, doneIds: [...payable.map((p) => p.id), ...freeDoneIds], orderId };
}


/** Une commande gratuite, validée d'office. */
function insertFreeOrder(tx: Tx, userId: string, items: { id: string; name: string }[]) {
  const orderId = crypto.randomUUID();
  tx.insert(shopOrder)
    .values({ id: orderId, userId, reference: newOrderReference(), method: "free", status: "paid", totalCents: 0, paidAt: new Date() })
    .run();
  for (const p of items) {
    tx.insert(shopOrderItem).values({ orderId, productId: p.id, name: p.name, priceCents: 0 }).run();
  }
}
