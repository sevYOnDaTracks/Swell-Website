import "server-only";
import { and, count, desc, eq, exists, inArray, isNotNull, like as sqlLike, ne, or, sql } from "drizzle-orm";
import { db } from "@/db";
import { orderMethods, product, shopOrder, shopOrderItem, user } from "@/db/schema";
import { makeT, type Lang } from "./i18n";
import { formatMinor, orderAmount } from "./money";
import { isMobileMethod, methodLabel, type PaymentOptions } from "./payments";
import { formatPrice } from "./shop-format";

/** Coordonnées du virement. Sans IBAN configuré sur le serveur, le paiement par virement reste fermé. */
export function getTransferDetails() {
  const iban = process.env.BANK_TRANSFER_IBAN?.trim();
  const holder = process.env.BANK_TRANSFER_HOLDER?.trim();
  return iban && holder ? { iban, holder } : null;
}

/** Adresse PayPal qui reçoit les paiements. Sans elle, PayPal n'est pas proposé. */
export function getPaypalEmail() {
  return process.env.PAYPAL_EMAIL?.trim() || null;
}

/** Numéros Wave et Orange Money (WAVE_NUMBER, ORANGE_MONEY_NUMBER) et nom affiché (MOBILE_MONEY_NAME). */
export function getMobileMoney() {
  return {
    wave: process.env.WAVE_NUMBER?.trim() || null,
    orange_money: process.env.ORANGE_MONEY_NUMBER?.trim() || null,
    name: process.env.MOBILE_MONEY_NAME?.trim() || null,
  };
}

/** Numéro (ou adresse email) Wero qui reçoit les paiements (WERO_NUMBER), et nom affiché (WERO_NAME). */
export function getWero() {
  const id = process.env.WERO_NUMBER?.trim();
  return id ? { id, name: process.env.WERO_NAME?.trim() || null } : null;
}

/** Moyens de paiement ouverts sur le serveur. */
export function getPaymentOptions(): PaymentOptions {
  const mobile = getMobileMoney();
  return {
    paypal: !!getPaypalEmail(),
    wero: !!getWero(),
    transfer: !!getTransferDetails(),
    wave: !!mobile.wave,
    orange_money: !!mobile.orange_money,
  };
}

/** Toutes les coordonnées de paiement, pour afficher les instructions au client. */
export function getPaymentDetails() {
  return { paypalEmail: getPaypalEmail(), transfer: getTransferDetails(), mobile: getMobileMoney(), wero: getWero() };
}

/** Montant d'une commande ou d'une réservation : prix en euros, et montant payé dans sa devise s'il est connu. */
type PayableAmount = { totalCents: number; currency?: string | null; payAmount?: number | null };

/**
 * Phrase qui explique comment payer (emails des commandes et des réservations), dans la langue du client.
 * Le montant est celui gardé sur la commande, dans sa devise (orderAmount) : jamais reconverti.
 */
export function paymentInstructionText(method: string, amount: PayableAmount, reference: string, proofHint: boolean, lang: Lang = "fr") {
  const t = makeT(lang);
  const paid = orderAmount({ ...amount, method });
  const total = formatMinor(paid.minor, paid.currency, lang);
  const label = methodLabel(method, lang);
  const { paypalEmail, transfer, mobile, wero } = getPaymentDetails();
  const mobileNumber = isMobileMethod(method) ? mobile[method] : null;
  if (mobileNumber) {
    // Équivalent en euros entre parenthèses, en français seulement (comme avant).
    const euros = lang === "fr" && paid.currency === "XOF" ? ` (${formatPrice(amount.totalCents)})` : "";
    const name = mobile.name ? ` (${mobile.name})` : "";
    return t(
      `Envoie ${total}${euros} par ${label} au ${mobileNumber}${name}, avec la référence ${reference} en message si possible.${proofHint ? " Ensuite, envoie la capture du paiement depuis ton espace : je valide dès réception." : ""}`,
      `Send ${total} with ${label} to ${mobileNumber}${name}, with the reference ${reference} in the message if you can.${proofHint ? " Then send a screenshot of the payment from your account: I'll confirm your order as soon as I get it." : ""}`,
    );
  }
  if (method === "wero" && wero) {
    const name = wero.name ? ` (${wero.name})` : "";
    return t(
      `Envoie ${total} avec Wero (depuis l'app de ta banque ou l'app Wero) au ${wero.id}${name}, avec la référence ${reference} dans le message.`,
      `Send ${total} with Wero (from your banking app or the Wero app) to ${wero.id}${name}, with the reference ${reference} in the message.`,
    );
  }
  if (method === "paypal" && paypalEmail) {
    const pounds = paid.currency === "GBP" ? t(" (en livres sterling, GBP)", " (in pounds, GBP)") : "";
    return t(
      `Envoie ${total}${pounds} sur PayPal à ${paypalEmail}, avec la référence ${reference} dans le message. Important : choisis « Envoyer de l'argent à des amis et proches » (paiement entre amis), pas « Biens et services ». Un paiement en Biens et services ne peut pas valider ta commande.`,
      `Send ${total}${pounds} on PayPal to ${paypalEmail}, with the reference ${reference} in the message. Important: choose "Sending to a friend" (Friends and Family), not "Goods and services". A Goods and services payment cannot confirm your order.`,
    );
  }
  if (transfer) {
    return t(
      `Fais un virement de ${total} à ${transfer.holder}, IBAN ${transfer.iban}, avec la référence ${reference} dans le libellé.`,
      `Make a bank transfer of ${total} to ${transfer.holder}, IBAN ${transfer.iban}, with the reference ${reference} as the payment reference.`,
    );
  }
  return null;
}

// Sans O, 0, I ni 1 : la référence se recopie sans erreur dans un libellé de virement.
const REFERENCE_LETTERS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export function newOrderReference() {
  const bytes = crypto.getRandomValues(new Uint8Array(6));
  return `SW-${Array.from(bytes, (b) => REFERENCE_LETTERS[b % REFERENCE_LETTERS.length]).join("")}`;
}

/** Vrai si ce client a une commande payée contenant ce produit. */
export async function hasPurchased(userId: string, productId: string) {
  const [row] = await db
    .select({ id: shopOrderItem.id })
    .from(shopOrderItem)
    .innerJoin(shopOrder, eq(shopOrderItem.orderId, shopOrder.id))
    .where(and(eq(shopOrder.userId, userId), eq(shopOrder.status, "paid"), eq(shopOrderItem.productId, productId)))
    .limit(1);
  return !!row;
}

/** Produits téléchargeables par ce client (un seul exemplaire par produit). */
export async function getPurchases(userId: string) {
  const rows = await db
    .select({
      itemId: shopOrderItem.id,
      productId: shopOrderItem.productId,
      name: shopOrderItem.name,
      paidAt: shopOrder.paidAt,
      available: product.downloadFile,
      downloadSize: product.downloadSize,
      installerMacSize: product.installerMacSize,
      installerWinSize: product.installerWinSize,
      extraUrl: product.extraUrl,
      extraLabel: product.extraLabel,
      type: product.type,
      slug: product.slug,
      coverFile: product.coverFile,
    })
    .from(shopOrderItem)
    .innerJoin(shopOrder, eq(shopOrderItem.orderId, shopOrder.id))
    .leftJoin(product, eq(shopOrderItem.productId, product.id))
    .where(and(eq(shopOrder.userId, userId), eq(shopOrder.status, "paid")))
    .orderBy(desc(shopOrder.paidAt));

  const seen = new Set<string>();
  return rows.filter((row) => {
    const key = row.productId ?? row.itemId;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

async function itemsByOrder(orderIds: string[]) {
  type Item = typeof shopOrderItem.$inferSelect & { productType: string | null };
  if (orderIds.length === 0) return new Map<string, Item[]>();
  const rows = await db
    .select({ item: shopOrderItem, productType: product.type })
    .from(shopOrderItem)
    .leftJoin(product, eq(shopOrderItem.productId, product.id))
    .where(inArray(shopOrderItem.orderId, orderIds));
  const items: Item[] = rows.map((r) => ({ ...r.item, productType: r.productType }));
  const grouped = new Map<string, typeof items>();
  for (const item of items) {
    grouped.set(item.orderId, [...(grouped.get(item.orderId) ?? []), item]);
  }
  return grouped;
}

/** Historique complet des commandes du client, de la plus récente à la plus ancienne. */
export async function getOrderHistory(userId: string) {
  const orders = await db.select().from(shopOrder).where(eq(shopOrder.userId, userId)).orderBy(desc(shopOrder.createdAt));
  const items = await itemsByOrder(orders.map((o) => o.id));
  return orders.map((o) => ({ ...o, items: items.get(o.id) ?? [] }));
}

/** Commandes en attente de paiement du client. */
export async function getPendingOrders(userId: string) {
  const orders = await db
    .select()
    .from(shopOrder)
    .where(and(eq(shopOrder.userId, userId), eq(shopOrder.status, "pending")))
    .orderBy(desc(shopOrder.createdAt));
  const items = await itemsByOrder(orders.map((o) => o.id));
  return orders.map((o) => ({ ...o, items: items.get(o.id) ?? [] }));
}

/** Commandes payantes et cadeaux pour l'admin (les gratuites ne demandent aucune action), avec recherche et pages. */
export async function getAdminOrders(filters: { q?: string; status?: string; method?: string; limit: number; offset: number }) {
  const q = filters.q?.trim();
  const like = q ? `%${q}%` : null;
  const where = and(
    ne(shopOrder.method, "free"),
    like
      ? or(
          sqlLike(shopOrder.reference, like),
          sqlLike(user.name, like),
          sqlLike(user.email, like),
          exists(
            db
              .select({ one: sql`1` })
              .from(shopOrderItem)
              .where(and(eq(shopOrderItem.orderId, shopOrder.id), sqlLike(shopOrderItem.name, like))),
          ),
        )
      : undefined,
    filters.status === "gift"
      ? eq(shopOrder.method, "gift")
      : filters.status === "pending" || filters.status === "paid" || filters.status === "cancelled"
        ? and(eq(shopOrder.status, filters.status), ne(shopOrder.method, "gift"))
        : undefined,
    filters.status === "proof" ? and(eq(shopOrder.status, "pending"), isNotNull(shopOrder.proofSentAt)) : undefined,
    filters.method && (orderMethods as readonly string[]).includes(filters.method)
      ? eq(shopOrder.method, filters.method as (typeof orderMethods)[number])
      : undefined,
  );

  const [[{ total }], orders] = await Promise.all([
    db.select({ total: count() }).from(shopOrder).innerJoin(user, eq(shopOrder.userId, user.id)).where(where),
    db
      .select({
        id: shopOrder.id,
        reference: shopOrder.reference,
        method: shopOrder.method,
        status: shopOrder.status,
        totalCents: shopOrder.totalCents,
        currency: shopOrder.currency,
        payAmount: shopOrder.payAmount,
        promoCode: shopOrder.promoCode,
        proofSentAt: shopOrder.proofSentAt,
        discountCents: shopOrder.discountCents,
        createdAt: shopOrder.createdAt,
        paidAt: shopOrder.paidAt,
        clientName: user.name,
        clientEmail: user.email,
      })
      .from(shopOrder)
      .innerJoin(user, eq(shopOrder.userId, user.id))
      .where(where)
      .orderBy(desc(shopOrder.createdAt))
      .limit(filters.limit)
      .offset(filters.offset),
  ]);
  const items = await itemsByOrder(orders.map((o) => o.id));
  return { total, orders: orders.map((o) => ({ ...o, items: items.get(o.id) ?? [] })) };
}

/** Nombre de commandes par onglet de l'admin (hors commandes gratuites). */
export async function getAdminOrderCounts() {
  const rows = await db
    .select({ status: shopOrder.status, method: shopOrder.method, proof: shopOrder.proofSentAt })
    .from(shopOrder)
    .where(ne(shopOrder.method, "free"));
  const gift = rows.filter((r) => r.method === "gift").length;
  const sold = rows.filter((r) => r.method !== "gift");
  return {
    pending: sold.filter((r) => r.status === "pending").length,
    proof: sold.filter((r) => r.status === "pending" && r.proof).length,
    paid: sold.filter((r) => r.status === "paid").length,
    cancelled: sold.filter((r) => r.status === "cancelled").length,
    gift,
    all: rows.length,
  };
}

/** Une commande du client, retrouvée par sa référence (SW-XXXXXX). Null si elle n'est pas à lui. */
export async function getMyOrder(userId: string, reference: string) {
  const [order] = await db
    .select()
    .from(shopOrder)
    .where(and(eq(shopOrder.userId, userId), eq(shopOrder.reference, reference.toUpperCase())));
  if (!order) return null;
  const items = await db.select().from(shopOrderItem).where(eq(shopOrderItem.orderId, order.id));
  return { ...order, items };
}

/** Les instrumentales se vendent sur mix.swell-audio.fr, le reste sur la boutique : chaque site montre ses commandes. */
export const orderSite = (order: { items: { productType?: string | null }[] }) =>
  order.items.some((i) => i.productType === "instrumental") ? "mix" : "shop";
