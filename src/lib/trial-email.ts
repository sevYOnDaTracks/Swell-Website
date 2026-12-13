import "server-only";
import { sendEmail, SITE_URL } from "./email";
import { makeT, type Lang } from "./i18n";
import type { Formula } from "./subscription-plans";

const longDate = (lang: Lang) => new Intl.DateTimeFormat(lang === "en" ? "en-GB" : "fr-FR", { day: "numeric", month: "long", timeZone: "Europe/Paris" });

/** Email « ton essai commence », envoyé depuis le site comme depuis l'app. */
export function sendTrialStartedEmail(to: string, formula: Formula, endsAt: Date, trialDays: number, lang: Lang) {
  const t = makeT(lang);
  const until = longDate(lang).format(endsAt);
  return sendEmail({
    to,
    subject: t(`Ton essai ${formula.name} commence 🎧`, `Your ${formula.name} trial starts now 🎧`),
    title: t(`${trialDays} jours pour essayer ${formula.name}`, `${trialDays} days to try ${formula.name}`),
    paragraphs: [
      t(`Ton essai est actif jusqu'au ${until}.`, `Your trial is active until ${until}.`),
      t(
        "Les plugins de la formule sont dans ton espace, chacun avec sa clé de licence : télécharge ceux que tu veux, puis colle la clé au premier lancement.",
        "The plan's plugins are in your account, each with its licence key: download the ones you want, then paste the key on first launch.",
      ),
      t(
        "Pour continuer après l'essai, prends un pass d'un mois ou d'un an : les mêmes clés continuent de marcher, rien à réinstaller.",
        "To keep going after the trial, get a one-month or one-year pass: the same keys keep working, nothing to reinstall.",
      ),
    ],
    cta: { label: t("Ouvrir mon espace", "Open my account"), href: `${SITE_URL}/compte/plugins` },
  });
}
