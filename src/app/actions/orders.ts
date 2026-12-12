"use server";

import { and, eq, inArray, isNull, ne } from "drizzle-orm";
import { refresh } from "next/cache";
import { after } from "next/server";
import { db } from "@/db";
import { license, product, shopOrder, shopOrderItem, subscriptionPeriod, user as userTable } from "@/db/schema";
import { deleteProof } from "@/lib/proofs";
import { sendOrderEmails } from "@/lib/order-emails";
import { placeOrder, type CheckoutResult, type Tx } from "@/lib/checkout";
import { hasPurchased, newOrderReference } from "@/lib/orders";
import type { PayMethod } from "@/lib/payments";
import { syncSubscriptionOrders } from "@/lib/subscriptions";
import { getCurrentUser, hasConfirmedEmail, requireAdmin, requireUser } from "@/lib/session";
import { getLang, getT } from "@/lib/i18n-server";

type ClaimResult = { ok: true } | { needsAccount: true } | { needsVerification: true } | { error: string };

/** Ajoute un produit gratuit à « Mes achats » : le téléchargement passe ensuite par le contrôle habituel. */
export async function claimFreeProduct(productId: string): Promise<ClaimResult> {
  const user = await getCurrentUser();
  if (!user) return { needsAccount: true };
  if (!hasConfirmedEmail(user)) return { needsVerification: true };

  const t = await getT();
  const [row] = await db.select().from(product).where(and(eq(product.id, productId), eq(product.published, true)));
  if (!row || row.priceCents !== 0) return { error: t("Ce produit n'est pas gratuit.", "This product isn't free.") };
  if (!row.downloadFile) return { error: t("Le fichier n'est pas encore disponible.", "The file isn't available yet.") };
  if (await hasPurchased(user.id, row.id)) return { ok: true };

  db.transaction((tx) => insertFreeOrder(tx, user.id, [row]));
  return { ok: true };
}

/**
 * Valide le panier. Les produits gratuits vont tout de suite dans « Mes achats » ;
 * les payants forment une commande en attente de paiement (voir placeOrder, partagé avec Swell Audio Desktop).
 */
export async function createOrder(
  productIds: string[],
  waivedWithdrawal: boolean,
  method: PayMethod,
  rawPromoCode?: string,
): Promise<CheckoutResult> {
  const user = await getCurrentUser();
  if (!user) return { needsAccount: true };
  if (!hasConfirmedEmail(user)) return { needsVerification: true };
  return placeOrder(user, { productIds, waivedWithdrawal, method, promoCode: rawPromoCode }, await getLang(), "/panier");
}

/** Une commande gratuite, validée d'office, comme claimFreeProduct. */
function insertFreeOrder(tx: Tx, userId: string, items: { id: string; name: string }[]) {
  const orderId = crypto.randomUUID();
  tx.insert(shopOrder)
    .values({ id: orderId, userId, reference: newOrderReference(), method: "free", status: "paid", totalCents: 0, paidAt: new Date() })
    .run();
  for (const p of items) {
    tx.insert(shopOrderItem).values({ orderId, productId: p.id, name: p.name, priceCents: 0 }).run();
  }
}

/**
 * L'admin offre des produits à un compte : une commande « offerte », validée d'office.
 * Elle passe par le même chemin qu'un achat : « Mes achats », clé de licence des VST, email.
 */
export async function giftProducts(userId: string, productIds: string[], rawNote: string): Promise<{ ok: true; gifted: string[] } | { error: string }> {
  await requireAdmin();
  const [target] = await db.select({ id: userTable.id }).from(userTable).where(eq(userTable.id, userId));
  if (!target) return { error: "Ce compte n'existe plus." };

  const wanted = [...new Set(productIds.filter((id) => typeof id === "string"))].slice(0, 50);
  if (wanted.length === 0) return { error: "Choisis au moins un produit." };

  // Non publiés compris : on peut offrir un plugin avant sa sortie.
  const rows = await db.select().from(product).where(inArray(product.id, wanted));
  const toGift: typeof rows = [];
  for (const p of rows) {
    if (!(await hasPurchased(userId, p.id))) toGift.push(p);
  }
  if (toGift.length === 0) return { error: rows.length > 1 ? "Ce compte possède déjà ces produits." : "Ce compte possède déjà ce produit." };

  const note = rawNote.trim().slice(0, 500) || null;
  const orderId = crypto.randomUUID();
  db.transaction((tx) => {
    tx.insert(shopOrder)
      .values({ id: orderId, userId, reference: newOrderReference(), method: "gift", status: "paid", totalCents: 0, paidAt: new Date(), giftNote: note })
      .run();
    for (const p of toGift) {
      tx.insert(shopOrderItem).values({ orderId, productId: p.id, name: p.name, priceCents: 0 }).run();
    }
  });

  after(() => sendOrderEmails(orderId, "gift"));
  refresh();
  return { ok: true, gifted: toGift.map((p) => p.name) };
}

/** Passe une commande en attente à un nouvel état : seul un état « en attente » peut changer. */
async function settleOrder(orderId: string, status: "paid" | "cancelled") {
  await requireAdmin();
  const updated = await db
    .update(shopOrder)
    .set({ status, paidAt: status === "paid" ? new Date() : null })
    .where(and(eq(shopOrder.id, orderId), eq(shopOrder.status, "pending")))
    .returning({ id: shopOrder.id, userId: shopOrder.userId });
  // Pass d'abonnement payé : la période d'accès est ajoutée tout de suite, avant l'email de confirmation.
  if (updated.length > 0 && status === "paid") await syncSubscriptionOrders(updated[0].userId);
  if (updated.length > 0) after(() => sendOrderEmails(orderId, status));
  refresh();
}

export async function markOrderPaid(orderId: string) {
  await settleOrder(orderId, "paid");
}

export async function cancelOrder(orderId: string) {
  await settleOrder(orderId, "cancelled");
}

/** Le client annule sa propre commande, tant qu'elle attend encore le paiement. */
export async function cancelMyOrder(orderId: string): Promise<{ ok: true } | { error: string }> {
  const user = await requireUser();
  const updated = await db
    .update(shopOrder)
    .set({ status: "cancelled" })
    .where(and(eq(shopOrder.id, orderId), eq(shopOrder.userId, user.id), eq(shopOrder.status, "pending")))
    .returning({ id: shopOrder.id });
  refresh();
  if (updated.length === 0) return { error: (await getT())("Cette commande ne peut plus être annulée.", "This order can't be cancelled any more.") };
  after(() => sendOrderEmails(orderId, "cancelled_by_client"));
  return { ok: true };
}

/**
 * Supprime une commande (tests, erreurs). Une commande payée ou offerte demande de retaper sa référence,
 * et ce qu'elle donnait au client est retiré : la période d'abonnement de ce pass, et les clés de licence
 * des produits qu'il n'a pas par une autre commande payée (les clés de démo et d'abonnement restent).
 */
export async function deleteOrder(orderId: string, typedReference: string): Promise<{ ok: true } | { error: string }> {
  await requireAdmin();
  const [order] = await db.select().from(shopOrder).where(eq(shopOrder.id, orderId));
  if (!order) return { error: "Cette commande n'existe plus." };
  const granted = order.status === "paid";
  if (granted && typedReference.trim().toUpperCase() !== order.reference) return { error: `Retape la référence ${order.reference} pour confirmer.` };

  const items = await db.select({ productId: shopOrderItem.productId }).from(shopOrderItem).where(eq(shopOrderItem.orderId, order.id));
  const productIds = items.flatMap((i) => (i.productId ? [i.productId] : []));
  // Produits que le client garde par une autre commande payée.
  const kept = granted && productIds.length
    ? await db
        .selectDistinct({ productId: shopOrderItem.productId })
        .from(shopOrderItem)
        .innerJoin(shopOrder, eq(shopOrderItem.orderId, shopOrder.id))
        .where(and(eq(shopOrder.userId, order.userId), eq(shopOrder.status, "paid"), ne(shopOrder.id, order.id), inArray(shopOrderItem.productId, productIds)))
    : [];
  const toRevoke = productIds.filter((id) => !kept.some((k) => k.productId === id));

  db.transaction((tx) => {
    if (granted) {
      tx.delete(subscriptionPeriod).where(eq(subscriptionPeriod.orderId, order.id)).run();
      if (toRevoke.length) {
        tx.delete(license)
          .where(
            and(
              eq(license.userId, order.userId),
              inArray(license.productId, toRevoke),
              eq(license.viaSubscription, false),
              isNull(license.trialEndsAt),
            ),
          )
          .run();
      }
    }
    tx.delete(shopOrder).where(eq(shopOrder.id, order.id)).run();
  });
  await deleteProof(order.proofFile);
  refresh();
  return { ok: true };
}
