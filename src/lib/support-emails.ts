import "server-only";
import { ADMIN_NOTIFY_EMAIL, sendEmail, SITE_URL } from "./email";
import { makeT, type Lang } from "./i18n";
import { subjectLabel } from "./support-format";

// Emails du support. Le lien de suivi marche avec ou sans compte (il porte le jeton secret de la demande).

type Ticket = { id: string; reference: string; token: string; name: string; email: string; subject: string };

export const ticketLink = (t: { reference: string; token: string }) => `${SITE_URL}/support/suivi/${t.reference}?t=${t.token}`;
const adminLink = (t: { id: string }) => `${SITE_URL}/admin/support/${t.id}`;
const excerpt = (body: string) => (body.length > 600 ? `${body.slice(0, 600)}…` : body);

/** Nouvelle demande : accusé de réception au client, alerte à Swell. */
export async function sendTicketCreated(t: Ticket, body: string, lang: Lang = "fr") {
  const firstName = t.name.trim().split(/\s+/)[0] || "";
  const tr = makeT(lang);
  await Promise.all([
    sendEmail({
      to: t.email,
      subject: tr(`Ta demande ${t.reference} est bien reçue`, `We've got your request ${t.reference}`),
      title: tr("On a bien reçu ta demande", "We've got your request"),
      paragraphs: [
        tr(`Salut ${firstName},`, `Hi ${firstName},`),
        tr(
          `Ta demande « ${subjectLabel(t.subject)} » porte la référence ${t.reference}. On te répond au plus vite, en général dans la journée.`,
          `Your request "${subjectLabel(t.subject, "en")}" has the reference ${t.reference}. We'll get back to you as soon as we can, usually within the day.`,
        ),
        tr(
          "Tu peux suivre l'échange et ajouter des précisions depuis le lien ci-dessous.",
          "You can follow the conversation and add details from the link below.",
        ),
      ],
      cta: { label: tr("Suivre ma demande", "Follow my request"), href: ticketLink(t) },
    }),
    sendEmail({
      to: ADMIN_NOTIFY_EMAIL,
      subject: `Support ${t.reference} : ${subjectLabel(t.subject)}`,
      title: `Nouvelle demande de ${t.name}`,
      paragraphs: [`${t.name} (${t.email}) · ${subjectLabel(t.subject)}`, excerpt(body)],
      cta: { label: "Répondre", href: adminLink(t) },
    }),
  ]);
}

/** Swell a répondu : le client reçoit la réponse et le lien pour continuer. */
export async function sendAdminReply(t: Ticket, body: string, closed: boolean, lang: Lang = "fr") {
  const tr = makeT(lang);
  await sendEmail({
    to: t.email,
    subject: tr(`Réponse à ta demande ${t.reference}`, `Reply to your request ${t.reference}`),
    title: closed ? tr("Ta demande est résolue", "Your request is resolved") : tr("Swell t'a répondu", "Swell replied"),
    paragraphs: [
      excerpt(body),
      closed
        ? tr(
            "Si ce n'est pas réglé, réponds depuis le lien ci-dessous : la demande sera rouverte.",
            "If it's not sorted, reply from the link below: the request will be reopened.",
          )
        : tr("Pour répondre, utilise le lien ci-dessous.", "To reply, use the link below."),
    ],
    cta: { label: closed ? tr("Voir la demande", "View the request") : tr("Répondre", "Reply"), href: ticketLink(t) },
  });
}

/** Le client a répondu : alerte à Swell. */
export async function sendClientReply(t: Ticket, body: string) {
  await sendEmail({
    to: ADMIN_NOTIFY_EMAIL,
    subject: `Support ${t.reference} : nouveau message de ${t.name}`,
    title: `${t.name} a répondu`,
    paragraphs: [excerpt(body)],
    cta: { label: "Voir la demande", href: adminLink(t) },
  });
}
