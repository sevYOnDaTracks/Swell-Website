import "server-only";
import { asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { subscriptionPeriod, subscriptionReminder, user } from "@/db/schema";
import { sendEmail, SITE_URL } from "./email";
import { makeT, type Lang } from "./i18n";
import { findFormula } from "./subscription-plans";
import { getSubscriptionSettings } from "./subscriptions";

// Rappels de fin d'accès, envoyés par le cron du soir (/api/cron/reminders), formule par formule.
// Pas de prélèvement automatique : ces emails sont ce qui fait revenir les abonnés.
//  - pass payé ou offert : N jours avant (réglable dans l'admin), la veille, puis le jour où l'accès s'arrête ;
//  - essai gratuit : N jours avant (réglable), puis à la fin.
// Un seul email par client, formule, date de fin et type de rappel (table subscription_reminder).

const DAY = 24 * 60 * 60 * 1000;
// Emails dans la langue du compte (user.lang, gardée à la dernière commande), français par défaut.
const longDates: Record<Lang, Intl.DateTimeFormat> = {
  fr: new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "numeric", month: "long", timeZone: "Europe/Paris" }),
  en: new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "Europe/Paris" }),
};

type Kind = "soon" | "tomorrow" | "ended";

export async function sendSubscriptionReminders() {
  const settings = await getSubscriptionSettings();
  const periods = await db.select().from(subscriptionPeriod).orderBy(asc(subscriptionPeriod.endsAt));
  const groups = new Map<string, typeof periods>();
  const paidUsers = new Set<string>();
  for (const p of periods) {
    const formulaId = p.formulaId ?? settings.formulas[0]?.id ?? "";
    const key = `${p.userId}\u0000${formulaId}`;
    groups.set(key, [...(groups.get(key) ?? []), p]);
    if (p.kind !== "trial") paidUsers.add(p.userId);
  }

  const now = Date.now();
  let sent = 0;
  for (const [key, list] of groups) {
    const [userId, formulaId] = key.split("\u0000");
    const endsAt = list[list.length - 1].endsAt;
    const left = endsAt.getTime() - now;
    // Trop tôt pour un rappel, ou fini depuis plus de 3 jours : rien à envoyer.
    if (left > Math.max(settings.reminderDays, settings.trialReminderDays) * DAY || left < -3 * DAY) continue;
    const trialOnly = !paidUsers.has(userId);
    const formula = findFormula(settings, formulaId);
    // Formule supprimée depuis : plus rien à renouveler.
    if (!formula) continue;

    const kind: Kind | null =
      left <= 0 ? "ended" : left <= DAY ? (trialOnly ? null : "tomorrow") : left <= (trialOnly ? settings.trialReminderDays : settings.reminderDays) * DAY ? "soon" : null;
    if (!kind) continue;

    // Noté avant l'envoi : un plantage au milieu ne renvoie jamais deux fois le même email.
    const inserted = await db
      .insert(subscriptionReminder)
      .values({ userId, endsAt, kind: `${formula.id}:${kind}` })
      .onConflictDoNothing()
      .returning({ userId: subscriptionReminder.userId });
    if (inserted.length === 0) continue;

    const [client] = await db.select({ name: user.name, email: user.email, lang: user.lang }).from(user).where(eq(user.id, userId));
    if (!client) continue;
    const lang: Lang = client.lang === "en" ? "en" : "fr";
    const t = makeT(lang);
    const firstName = client.name.trim().split(/\s+/)[0] || "";
    const cta = {
      label: trialOnly ? t("Choisir mon pass", "Choose my pass") : t("Prolonger mon accès", "Extend my access"),
      href: `${SITE_URL}/abonnement#formules`,
    };
    const day = longDates[lang].format(endsAt);
    const name = formula.name;

    if (kind === "ended") {
      await sendEmail({
        to: client.email,
        lang,
        subject: trialOnly
          ? t(`Ton essai ${name} est terminé`, `Your ${name} trial has ended`)
          : t(`Ton abonnement ${name} est arrivé à son terme`, `Your ${name} subscription has ended`),
        title: trialOnly ? t("Ton essai est terminé", "Your trial has ended") : t("Ton accès est arrivé à son terme", "Your access has ended"),
        paragraphs: [
          t(`Salut ${firstName},`, `Hi ${firstName},`),
          trialOnly
            ? t(
                `Ton essai gratuit de ${name} vient de se terminer. Pour continuer, prends un pass d'un mois ou d'un an : tes clés reprennent tout de suite, rien à réinstaller.`,
                `Your free ${name} trial has just ended. To keep going, grab a one-month or one-year pass: your keys work again straight away, nothing to reinstall.`,
              )
            : t(
                `Ton pass ${name} vient de se terminer. Tes plugins marchent encore quelques jours : prends un nouveau pass pour ne pas les perdre. Ils se débloquent tout seuls dès que le paiement est validé.`,
                `Your ${name} pass has just ended. Your plugins keep working for a few more days: grab a new pass so you don't lose them. They unlock by themselves as soon as the payment is confirmed.`,
              ),
        ],
        cta,
      });
    } else {
      await sendEmail({
        to: client.email,
        lang,
        subject:
          kind === "tomorrow"
            ? t(`Ton abonnement ${name} se termine demain`, `Your ${name} subscription ends tomorrow`)
            : t(`Ton ${trialOnly ? "essai" : "abonnement"} ${name} se termine bientôt`, `Your ${name} ${trialOnly ? "trial" : "subscription"} ends soon`),
        title:
          kind === "tomorrow"
            ? t("Ton accès se termine demain", "Your access ends tomorrow")
            : t(`Ton ${trialOnly ? "essai" : "accès"} se termine ${day}`, `Your ${trialOnly ? "trial" : "access"} ends on ${day}`),
        paragraphs: [
          t(`Salut ${firstName},`, `Hi ${firstName},`),
          trialOnly
            ? t(
                `Ton essai gratuit de ${name} se termine ${day}. Pour continuer sans coupure, prends un pass d'un mois ou d'un an : tes clés restent les mêmes.`,
                `Your free ${name} trial ends on ${day}. To keep going without a break, grab a one-month or one-year pass: your keys stay the same.`,
              )
            : t(
                `Ton accès à ${name} se termine ${day}. Rien n'est prélevé automatiquement : prends un nouveau pass, il s'ajoute à la suite et tu ne perds aucun jour.`,
                `Your access to ${name} ends on ${day}. Nothing is charged automatically: grab a new pass, it's added on top and you don't lose a single day.`,
              ),
          t(
            "Paiement par PayPal, Wero, virement, Wave ou Orange Money, comme pour une commande.",
            "Pay with PayPal, Wero, bank transfer, Wave or Orange Money, just like an order.",
          ),
        ],
        cta,
      });
    }
    sent += 1;
  }
  return sent;
}
