import "server-only";
import { and, eq, gt, gte, ne, sql } from "drizzle-orm";
import { after } from "next/server";
import { db } from "@/db";
import { product, setting, shopOrder, shopOrderItem, subscriptionPeriod, user } from "@/db/schema";
import { sendEmail, SITE_URL } from "./email";
import { makeT, type Lang } from "./i18n";
import { findFormula, type Formula, type SubscriptionSettings } from "./subscription-plans";
import { getSubscriptionSettings, giftSubscriptionDaysOnce } from "./subscriptions";

// Promo « achète un plugin, toute la gamme est offerte » (réglée dans /admin/abonnements, onglet Promo acheteurs) :
// le Noël Swell Audio 2026, jusqu'au 31 décembre 2026 à 23 h 59 (heure de Paris) par défaut.
//
// Tant qu'elle est ouverte, chaque compte qui a payé au moins un plugin (avant ou pendant la promo) reçoit une
// seule fois des jours offerts d'une formule (All Access par défaut, 30 jours). C'est une période « gift » comme
// celles de l'admin : clés des plugins, rappels de fin et renouvellement marchent déjà tout seuls.
//  - Un plugin acheté = une commande payée avec de l'argent (pas un cadeau de l'admin ni une commande à 0 €
//    grâce à un code promo), avec un VST d'au moins minCents.
//  - Donnée à la validation du paiement, à la lecture de l'abonnement (site, app), et d'un coup à tous les
//    acheteurs déjà là depuis l'admin. Une fois par compte : le mot BUYER_GIFT_NOTE marque la période.

const SETTINGS_KEY = "buyer-gift";
export const BUYER_GIFT_NOTE = "Promo acheteurs : gamme complète offerte";

export type BuyerGiftSettings = {
  enabled: boolean;
  // Dernier jour pour en profiter (ISO, fin de journée à Paris), vide = sans fin.
  endsAt: string | null;
  // Formule offerte (vide = celle qui comprend tous les plugins, All Access).
  formulaId: string | null;
  days: number;
  // Prix minimum du plugin acheté, en centimes (1 = n'importe quel plugin payant).
  minCents: number;
};

export const DEFAULT_BUYER_GIFT: BuyerGiftSettings = { enabled: false, endsAt: "2026-12-31", formulaId: null, days: 30, minCents: 1 };

export async function getBuyerGiftSettings(): Promise<BuyerGiftSettings> {
  const [row] = await db.select({ value: setting.value }).from(setting).where(eq(setting.key, SETTINGS_KEY));
  if (!row) return DEFAULT_BUYER_GIFT;
  try {
    return { ...DEFAULT_BUYER_GIFT, ...(JSON.parse(row.value) as Partial<BuyerGiftSettings>) };
  } catch {
    return DEFAULT_BUYER_GIFT;
  }
}

export async function saveBuyerGiftSettings(value: BuyerGiftSettings) {
  const json = JSON.stringify(value);
  await db.insert(setting).values({ key: SETTINGS_KEY, value: json }).onConflictDoUpdate({ target: setting.key, set: { value: json } });
}

/** Formule offerte : celle choisie, sinon celle qui comprend tous les plugins (All Access), sinon la première. */
export function buyerGiftFormula(gift: BuyerGiftSettings, settings: SubscriptionSettings): Formula | undefined {
  if (gift.formulaId) return findFormula(settings, gift.formulaId);
  const all = settings.formulas.filter((f) => f.allPlugins && f.excludedProductIds.length === 0);
  return all.find((f) => /all\s*access/i.test(f.name)) ?? all[0] ?? settings.formulas[0];
}

/** Fin de la promo : fin du dernier jour, heure de Paris (null = sans fin). */
export function buyerGiftEnd(gift: BuyerGiftSettings): Date | null {
  if (!gift.endsAt) return null;
  const day = gift.endsAt.slice(0, 10);
  // Minuit à Paris (23 h UTC l'hiver ; l'été, la promo dure une heure de plus).
  const end = new Date(`${day}T23:00:00Z`);
  return Number.isNaN(end.getTime()) ? null : end;
}

export function isBuyerGiftOpen(gift: BuyerGiftSettings, now = Date.now()) {
  const end = buyerGiftEnd(gift);
  return gift.enabled && gift.days > 0 && (!end || now < end.getTime());
}

/** Condition d'un achat qui compte : commande payée avec de l'argent, avec un VST d'au moins minCents. */
const qualifyingPurchase = (minCents: number) =>
  and(
    eq(shopOrder.status, "paid"),
    ne(shopOrder.method, "gift"),
    gt(shopOrder.totalCents, 0),
    eq(product.type, "vst"),
    gte(shopOrderItem.priceCents, Math.max(1, minCents)),
  );

async function hasQualifyingPurchase(userId: string, minCents: number) {
  const [row] = await db
    .select({ id: shopOrder.id })
    .from(shopOrder)
    .innerJoin(shopOrderItem, eq(shopOrderItem.orderId, shopOrder.id))
    .innerJoin(product, eq(shopOrderItem.productId, product.id))
    .where(and(eq(shopOrder.userId, userId), qualifyingPurchase(minCents)))
    .limit(1);
  return !!row;
}

/** Vrai si cette période d'accès vient de la promo acheteurs. */
export const isBuyerGiftPeriod = (p: { kind: string; note: string | null } | undefined) => !!p && p.kind === "gift" && p.note === BUYER_GIFT_NOTE;

async function alreadyGranted(userId: string) {
  const [row] = await db
    .select({ id: subscriptionPeriod.id })
    .from(subscriptionPeriod)
    .where(and(eq(subscriptionPeriod.userId, userId), eq(subscriptionPeriod.kind, "gift"), eq(subscriptionPeriod.note, BUYER_GIFT_NOTE)))
    .limit(1);
  return !!row;
}

/** Lance l'email après la réponse quand on est dans une requête, sinon tout de suite. */
function later(task: () => Promise<unknown>) {
  try {
    after(task);
  } catch {
    void task().catch(() => {});
  }
}

type Granted = { email: string; name: string; lang: Lang; endsAt: Date };

/** Donne la promo à ce compte s'il y a droit et ne l'a pas encore eue (sans email). */
async function grantOne(userId: string, gift: BuyerGiftSettings, formula: Formula): Promise<Granted | null> {
  if (await alreadyGranted(userId)) return null;
  if (!(await hasQualifyingPurchase(userId, gift.minCents))) return null;
  const endsAt = await giftSubscriptionDaysOnce(userId, formula.id, gift.days, BUYER_GIFT_NOTE);
  if (!endsAt) return null;
  const [account] = await db.select({ email: user.email, name: user.name, lang: user.lang }).from(user).where(eq(user.id, userId));
  return account ? { email: account.email, name: account.name, lang: account.lang === "en" ? "en" : "fr", endsAt } : null;
}

async function openGift() {
  const gift = await getBuyerGiftSettings();
  if (!isBuyerGiftOpen(gift)) return null;
  const formula = buyerGiftFormula(gift, await getSubscriptionSettings());
  return formula ? { gift, formula } : null;
}

/**
 * Donne la promo à ce compte s'il y a droit et ne l'a pas encore eue, et lui envoie l'email.
 * Renvoie true si elle vient d'être donnée.
 */
export async function grantBuyerGift(userId: string): Promise<boolean> {
  const open = await openGift();
  if (!open) return false;
  const done = await grantOne(userId, open.gift, open.formula);
  if (done) later(() => sendBuyerGiftEmail(done.email, done.name, open.formula, open.gift.days, done.endsAt, done.lang));
  return !!done;
}

/** Comptes qui ont droit à la promo et ne l'ont pas encore (pour l'admin). */
export async function getBuyerGiftCandidates(minCents: number) {
  const rows = await db
    .selectDistinct({ userId: shopOrder.userId })
    .from(shopOrder)
    .innerJoin(shopOrderItem, eq(shopOrderItem.orderId, shopOrder.id))
    .innerJoin(product, eq(shopOrderItem.productId, product.id))
    .where(
      and(
        qualifyingPurchase(minCents),
        sql`not exists (select 1 from ${subscriptionPeriod} where ${subscriptionPeriod.userId} = ${shopOrder.userId} and ${subscriptionPeriod.kind} = 'gift' and ${subscriptionPeriod.note} = ${BUYER_GIFT_NOTE})`,
      ),
    );
  return rows.map((r) => r.userId);
}

/** Nombre de comptes qui ont déjà reçu la promo. */
export async function countBuyerGiftsGranted() {
  const [row] = await db
    .select({ n: sql<number>`count(distinct ${subscriptionPeriod.userId})` })
    .from(subscriptionPeriod)
    .where(and(eq(subscriptionPeriod.kind, "gift"), eq(subscriptionPeriod.note, BUYER_GIFT_NOTE)));
  return Number(row?.n ?? 0);
}

/**
 * Donne la promo d'un coup à tous les acheteurs qui ne l'ont pas encore. Les emails partent ensuite,
 * un toutes les 600 ms (limite d'envoi de Resend), comme les campagnes. Renvoie le nombre de comptes.
 */
export async function grantBuyerGiftToAll() {
  const open = await openGift();
  if (!open) return 0;
  const granted: Granted[] = [];
  for (const userId of await getBuyerGiftCandidates(open.gift.minCents)) {
    const done = await grantOne(userId, open.gift, open.formula);
    if (done) granted.push(done);
  }
  later(async () => {
    for (const g of granted) {
      await sendBuyerGiftEmail(g.email, g.name, open.formula, open.gift.days, g.endsAt, g.lang);
      await new Promise((resolve) => setTimeout(resolve, 600));
    }
  });
  return granted.length;
}

const longDate = (lang: Lang) => new Intl.DateTimeFormat(lang === "en" ? "en-GB" : "fr-FR", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Paris" });

export function sendBuyerGiftEmail(to: string, name: string, formula: Formula, days: number, endsAt: Date, lang: Lang) {
  const t = makeT(lang);
  const until = longDate(lang).format(endsAt);
  const first = name.trim().split(/\s+/)[0] ?? "";
  const months = Math.round(days / 30);
  const span = days % 30 === 0 || Math.abs(days - months * 30) <= 2 ? t(`${months} mois`, `${months} month${months > 1 ? "s" : ""}`) : t(`${days} jours`, `${days} days`);
  return sendEmail({
    to,
    lang,
    subject: t(`Toute la gamme Swell t'est offerte pendant ${span} 🎁`, `The whole Swell range is yours for ${span} 🎁`),
    title: t(`Merci${first ? ` ${first}` : ""} : toute la gamme est à toi`, `Thank you${first ? ` ${first}` : ""}: the whole range is yours`),
    paragraphs: [
      t(
        `Parce que tu as acheté un plugin Swell, on t'offre ${formula.name} : tous les plugins de la gamme, jusqu'au ${until}.`,
        `Because you bought a Swell plugin, we're giving you ${formula.name}: every plugin in the range, until ${until}.`,
      ),
      t(
        "Ils sont déjà dans ton espace et dans l'app Swell Audio, chacun avec sa clé : installe ceux que tu veux, rien à payer.",
        "They're already in your account and in the Swell Audio app, each with its key: install whichever you like, nothing to pay.",
      ),
      t(
        "Les plugins que tu as achetés restent à toi pour toujours. On te préviendra avant la fin des autres, pour que tu puisses les garder avec un pass si tu veux.",
        "The plugins you bought stay yours forever. We'll let you know before the others end, so you can keep them with a pass if you like.",
      ),
    ],
    cta: { label: t("Voir mes plugins", "See my plugins"), href: `${SITE_URL}/compte/plugins` },
  });
}
