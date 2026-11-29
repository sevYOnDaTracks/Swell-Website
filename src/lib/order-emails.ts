import "server-only";
import { and, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { license, shopOrder, shopOrderItem, user } from "@/db/schema";
import { ADMIN_NOTIFY_EMAIL, sendEmail, SITE_URL } from "./email";
import { makeT, type Lang } from "./i18n";
import { ensureLicenses } from "./licenses";
import { formatOrderAmount, orderAmount } from "./money";
import { paymentInstructionText } from "./orders";
import { METHOD_LABELS } from "./payments";
import { formatPrice } from "./shop-format";
import { SUBSCRIPTION_NAME } from "./subscription-plans";
import { getSubscription } from "./subscriptions";

const longDates: Record<Lang, Intl.DateTimeFormat> = {
  fr: new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Paris" }),
  en: new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Paris" }),
};

// Emails des commandes. Appelés via after() : ils partent une fois la réponse
// envoyée, sans ralentir ni bloquer l'action.
// Emails au client dans sa langue (langue gardée sur la commande, sinon celle du compte) ;
// emails à l'admin en français. Montants : celui payé, dans la devise de la commande (jamais reconverti).

export async function sendOrderEmails(orderId: string, event: "created" | "paid" | "gift" | "cancelled" | "cancelled_by_client" | "proof") {
  const [order] = await db
    .select({
      userId: shopOrder.userId,
      reference: shopOrder.reference,
      method: shopOrder.method,
      giftNote: shopOrder.giftNote,
      totalCents: shopOrder.totalCents,
      currency: shopOrder.currency,
      payAmount: shopOrder.payAmount,
      orderLang: shopOrder.lang,
      userLang: user.lang,
      clientName: user.name,
      clientEmail: user.email,
    })
    .from(shopOrder)
    .innerJoin(user, eq(shopOrder.userId, user.id))
    .where(eq(shopOrder.id, orderId));
  if (!order) return;

  const items = await db
    .select({
      name: shopOrderItem.name,
      productId: shopOrderItem.productId,
      subscriptionDays: shopOrderItem.subscriptionDays,
      subscriptionFormula: shopOrderItem.subscriptionFormula,
    })
    .from(shopOrderItem)
    .where(eq(shopOrderItem.orderId, orderId));
  const lang: Lang = (order.orderLang ?? order.userLang) === "en" ? "en" : "fr";
  const t = makeT(lang);
  const longDate = longDates[lang];
  const subscriptionOnly = items.length > 0 && items.every((i) => i.subscriptionDays);
  const names = items.map((i) => i.name).join(", ");
  // Montant payé, dans la devise de la commande : pour le client dans sa langue, pour l'admin en français.
  const total = formatOrderAmount(order, lang);
  const paidCurrency = orderAmount(order).currency;
  const adminTotal = formatOrderAmount(order, "fr") + (paidCurrency !== "EUR" ? ` (${formatPrice(order.totalCents)})` : "");
  const account = { label: t("Voir mes plugins et achats", "See my plugins and purchases"), href: `${SITE_URL}/compte/plugins` };

  if (event === "created") {
    const instruction =
      paymentInstructionText(order.method, order, order.reference, true, lang) ??
      t("Les informations de paiement sont indiquées dans ton espace.", "You'll find the payment details in your account.");
    await Promise.all([
      sendEmail({
        to: order.clientEmail,
        lang,
        subject: t(`Ta commande ${order.reference} : paiement à effectuer`, `Your order ${order.reference}: payment to make`),
        title: t("Ta commande est enregistrée", "Your order is in"),
        paragraphs: [
          t(`Articles : ${names}. Total : ${total}.`, `Items: ${names}. Total: ${total}.`),
          instruction,
          subscriptionOnly
            ? t(
                "Dès que le paiement est vérifié, ton accès est ouvert ou prolongé et tu reçois un email.",
                "As soon as the payment is checked, your access opens (or is extended) and you get an email.",
              )
            : t(
                "Dès que le paiement est vérifié, tes fichiers apparaissent dans ton espace et tu reçois un email.",
                "As soon as the payment is checked, your files show up in your account and you get an email.",
              ),
        ],
        cta: account,
      }),
      sendEmail({
        to: ADMIN_NOTIFY_EMAIL,
        subject: `Nouvelle commande ${order.reference} : ${adminTotal}`,
        title: `Nouvelle commande par ${METHOD_LABELS[order.method] ?? order.method}`,
        paragraphs: [`${order.clientName} (${order.clientEmail})`, `Articles : ${names}. Total : ${adminTotal}.`, `Référence attendue : ${order.reference}.`],
        cta: { label: "Voir les commandes", href: `${SITE_URL}/admin/commandes` },
      }),
    ]);
  }

  // Clés de licence des VST de cette commande, à saisir dans le plugin au premier lancement.
  const licenseLines = async () => {
    await ensureLicenses(order.userId);
    const productIds = items.flatMap((i) => (i.productId ? [i.productId] : []));
    const keys = productIds.length
      ? await db
          .select({ name: license.productName, key: license.key })
          .from(license)
          .where(and(eq(license.userId, order.userId), inArray(license.productId, productIds)))
      : [];
    return keys.length
      ? [
          keys.length > 1
            ? t(
                "Tes clés de licence, à saisir dans chaque plugin au premier lancement (elles restent aussi dans ton espace) :",
                "Your licence keys, to enter in each plugin the first time you open it (they also stay in your account):",
              )
            : t(
                "Ta clé de licence, à saisir dans le plugin au premier lancement (elle reste aussi dans ton espace) :",
                "Your licence key, to enter in the plugin the first time you open it (it also stays in your account):",
              ),
          ...keys.map((k) => `${k.name}${t(" :", ":")} ${k.key}`),
          t(`Installer et activer pas à pas : ${SITE_URL}/boutique/aide`, `Install and activate, step by step: ${SITE_URL}/boutique/aide`),
        ]
      : [];
  };

  if (event === "gift") {
    await sendEmail({
      to: order.clientEmail,
      lang,
      subject: items.length > 1 ? t("Swell t'offre des produits 🎁", "Swell has a gift for you 🎁") : t(`Swell t'offre ${names} 🎁`, `Swell is giving you ${names} 🎁`),
      title: t("Un cadeau t'attend", "A gift is waiting for you"),
      paragraphs: [
        t(`Swell t'offre ${names}. C'est déjà dans ton espace, prêt à télécharger.`, `Swell is giving you ${names}. It's already in your account, ready to download.`),
        ...(order.giftNote ? [`« ${order.giftNote} »`] : []),
        ...(await licenseLines()),
      ],
      cta: account,
    });
  }

  if (event === "proof") {
    await sendEmail({
      to: ADMIN_NOTIFY_EMAIL,
      subject: `Justificatif reçu : commande ${order.reference}`,
      title: `Paiement ${METHOD_LABELS[order.method] ?? ""} à vérifier`,
      paragraphs: [
        `${order.clientName} (${order.clientEmail}) a envoyé la capture de son paiement.`,
        `Articles : ${names}. Montant attendu : ${adminTotal}. Référence : ${order.reference}.`,
        "Vérifie que l'argent est bien arrivé sur ton compte, puis valide la commande.",
      ],
      cta: { label: "Voir les commandes", href: `${SITE_URL}/admin/commandes` },
    });
  }

  if (event === "paid" && subscriptionOnly) {
    const sub = await getSubscription(order.userId);
    const access = sub.formulas.find((f) => f.formulaId === items[0].subscriptionFormula) ?? sub.formulas[0];
    await sendEmail({
      to: order.clientEmail,
      lang,
      subject: t(`${SUBSCRIPTION_NAME} ${access?.name ?? ""} : ton accès est prolongé`, `${SUBSCRIPTION_NAME} ${access?.name ?? ""}: your access is extended`),
      title: t("Ton abonnement est actif", "Your subscription is active"),
      paragraphs: [
        order.totalCents === 0
          ? t("Ta commande est validée.", "Your order is confirmed.")
          : t(`Merci ! Ton paiement de ${total} est bien reçu.`, `Thanks! Your payment of ${total} has been received.`),
        access
          ? t(`Ta formule ${access.name} est active jusqu'au ${longDate.format(access.endsAt)}.`, `Your ${access.name} plan is active until ${longDate.format(access.endsAt)}.`)
          : t(`${names} est actif.`, `${names} is active.`),
        t(
          "Tes plugins et leurs clés sont dans ton espace. Déjà installés ? Ils se débloquent tout seuls au prochain lancement.",
          "Your plugins and their keys are in your account. Already installed? They unlock by themselves next time you open them.",
        ),
      ],
      cta: account,
    });
  } else if (event === "paid") {
    await sendEmail({
      to: order.clientEmail,
      lang,
      subject: t(`Ta commande ${order.reference} est prête`, `Your order ${order.reference} is ready`),
      title: t("Tes fichiers sont disponibles", "Your files are ready"),
      paragraphs: [
        order.totalCents === 0
          ? t("Ta commande est validée.", "Your order is confirmed.")
          : t(`Merci ! Ton paiement de ${total} est bien reçu.`, `Thanks! Your payment of ${total} has been received.`),
        t(`Tu peux télécharger ${names} depuis ton espace.`, `You can download ${names} from your account.`),
        ...(await licenseLines()),
      ],
      cta: account,
    });
  }

  if (event === "cancelled") {
    await sendEmail({
      to: order.clientEmail,
      lang,
      subject: t(`Ta commande ${order.reference} est annulée`, `Your order ${order.reference} is cancelled`),
      title: t("Commande annulée", "Order cancelled"),
      paragraphs: [
        t(`Ta commande ${order.reference} (${names}) a été annulée.`, `Your order ${order.reference} (${names}) has been cancelled.`),
        t("Si tu as déjà payé, réponds à cet email pour que nous réglions ça.", "If you've already paid, reply to this email and we'll sort it out."),
      ],
      cta: account,
    });
  }

  if (event === "cancelled_by_client") {
    await Promise.all([
      sendEmail({
        to: order.clientEmail,
        lang,
        subject: t(`Ta commande ${order.reference} est annulée`, `Your order ${order.reference} is cancelled`),
        title: t("Commande annulée", "Order cancelled"),
        paragraphs: [
          t(
            `Tu as annulé ta commande ${order.reference} (${names}, ${total}). Aucun paiement n'est attendu.`,
            `You cancelled your order ${order.reference} (${names}, ${total}). No payment is expected.`,
          ),
          t(
            "Si tu avais déjà envoyé le paiement, réponds à cet email pour que nous réglions ça.",
            "If you'd already sent the payment, reply to this email and we'll sort it out.",
          ),
        ],
        cta: account,
      }),
      sendEmail({
        to: ADMIN_NOTIFY_EMAIL,
        subject: `Commande ${order.reference} annulée par le client`,
        title: "Commande annulée par le client",
        paragraphs: [`${order.clientName} (${order.clientEmail})`, `Articles : ${names}. Total : ${adminTotal}.`, "Aucun paiement n'est plus attendu pour cette référence."],
        cta: { label: "Voir les commandes", href: `${SITE_URL}/admin/commandes` },
      }),
    ]);
  }
}
