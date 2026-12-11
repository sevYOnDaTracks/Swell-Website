// Moyens de paiement (sans dépendance serveur : lu aussi dans le panier).
// Wero : paiement instantané entre comptes bancaires européens, depuis l'app de la banque ou l'app Wero.
// Mobile money (Côte d'Ivoire) : le client paie sur ton numéro Wave ou Orange Money,
// envoie la capture du paiement, et tu valides la commande depuis l'admin.

export type PayMethod = "paypal" | "wero" | "transfer" | "wave" | "orange_money";
export type MobileMethod = "wave" | "orange_money";

export const isMobileMethod = (m: string): m is MobileMethod => m === "wave" || m === "orange_money";

export const METHOD_LABELS: Record<string, string> = {
  paypal: "PayPal",
  wero: "Wero",
  transfer: "Virement bancaire",
  wave: "Wave",
  orange_money: "Orange Money",
  free: "Aucun (gratuit)",
  gift: "Offert par Swell",
};

const METHOD_LABELS_EN: Record<string, string> = {
  ...METHOD_LABELS,
  transfer: "Bank transfer",
  free: "None (free)",
  gift: "Gift from Swell",
};

/** Nom du moyen de paiement dans la langue du client (METHOD_LABELS reste le libellé français de l'admin). */
export const methodLabel = (method: string, lang: "fr" | "en") => (lang === "en" ? METHOD_LABELS_EN : METHOD_LABELS)[method] ?? method;

const METHOD_HINTS: Record<PayMethod, { fr: string; en: string }> = {
  paypal: { fr: "Entre amis, pas Biens et services", en: "Friends and Family, not Goods and services" },
  wero: { fr: "Depuis l'app de ta banque", en: "From your banking app" },
  transfer: { fr: "Virement bancaire (IBAN)", en: "Bank transfer (IBAN)" },
  wave: { fr: "Mobile money · Côte d'Ivoire", en: "Mobile money · Ivory Coast" },
  orange_money: { fr: "Mobile money · Côte d'Ivoire", en: "Mobile money · Ivory Coast" },
};

/** Petite aide sous chaque moyen de paiement, dans la langue du client. */
export const methodHint = (method: PayMethod, lang: "fr" | "en") => METHOD_HINTS[method][lang];

/** Ouverture de chaque moyen de paiement (réglée sur le serveur). */
export type PaymentOptions = Record<PayMethod, boolean>;

/** Ordre d'affichage des moyens de paiement. */
export const METHOD_ORDER: PayMethod[] = ["wave", "orange_money", "paypal", "wero", "transfer"];

/** Ordre selon la devise du visiteur : PayPal d'abord pour la livre (seul moyen pratique depuis le Royaume-Uni), sinon l'ordre habituel. */
export function methodOrderFor(currency: string): PayMethod[] {
  return currency === "GBP" ? ["paypal", "wero", "transfer", "wave", "orange_money"] : METHOD_ORDER;
}

// Taux fixe euro / franc CFA (BCEAO). Arrondi aux 5 FCFA supérieurs.
export const EUR_TO_XOF = 655.957;
export const toFcfa = (cents: number) => Math.ceil(((cents / 100) * EUR_TO_XOF) / 5) * 5;
export const formatFcfa = (cents: number) => `${new Intl.NumberFormat("fr-FR").format(toFcfa(cents))} FCFA`;
