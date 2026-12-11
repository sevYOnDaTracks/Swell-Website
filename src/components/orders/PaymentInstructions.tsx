"use client";

import { useLang } from "@/components/i18n/Prefs";
import { makeT } from "@/lib/i18n";
import { formatMinor, orderAmount } from "@/lib/money";
import { isMobileMethod, methodLabel } from "@/lib/payments";
import { formatPrice } from "@/lib/shop-format";
import { ProofUpload } from "./ProofUpload";

type Props = {
  // currency / payAmount : montant payé gardé sur la commande (absent sur les réservations et les anciennes commandes).
  order: { id: string; method: string; totalCents: number; currency?: string | null; payAmount?: number | null; reference: string; proofSentAt?: Date | null };
  paypalEmail: string | null;
  transfer: { iban: string; holder: string } | null;
  mobile?: { wave: string | null; orange_money: string | null; name: string | null };
  wero?: { id: string; name: string | null } | null;
  /** Mobile money : demande la capture du paiement (commandes). Faux pour les réservations. */
  withProof?: boolean;
};

/** Ce que le client doit faire pour régler une commande en attente. */
export function PaymentInstructions({ order, paypalEmail, transfer, mobile, wero, withProof = true }: Props) {
  const lang = useLang();
  const t = makeT(lang);
  // Montant de la commande dans sa devise (jamais reconverti) : FCFA en mobile money, euros ou livres sinon.
  const paid = orderAmount(order);
  const amount = formatMinor(paid.minor, paid.currency, lang);
  const amountLabel = t("Montant : ", "Amount: ");
  const mobileNumber = isMobileMethod(order.method) ? mobile?.[order.method] : null;
  if (mobileNumber) {
    return (
      <>
        <ol className="space-y-1.5">
          <li>
            <span className="text-muted">{t("1. Envoie ", "1. Send ")}</span>
            <span className="font-semibold">{amount}</span>
            <span className="text-muted">
              {/* Équivalent en euros, en français seulement (comme avant). */}
              {lang === "fr" && paid.currency === "XOF" ? ` (${formatPrice(order.totalCents)})` : ""}
              {t(` par ${methodLabel(order.method, lang)} au `, ` with ${methodLabel(order.method, lang)} to `)}
            </span>
            <span className="font-mono font-semibold">{mobileNumber}</span>
            {mobile?.name && <span className="text-muted"> ({mobile.name})</span>}
          </li>
          <li>
            <span className="text-muted">{t("2. En message, si possible : ", "2. In the message, if you can: ")}</span>
            <span className="font-mono font-semibold">{order.reference}</span>
          </li>
          {withProof && (
            <li className="text-muted">
              {t("3. Fais une capture d'écran de la confirmation et envoie-la ici.", "3. Take a screenshot of the confirmation and send it here.")}
            </li>
          )}
        </ol>
        {withProof && <ProofUpload orderId={order.id} sentAt={order.proofSentAt ?? null} />}
      </>
    );
  }
  if (order.method === "wero" && wero) {
    return (
      <>
        <dl className="space-y-1">
          <div>
            <dt className="inline text-muted">Wero{t(" : ", ": ")}</dt>
            <dd className="inline break-all font-mono">{wero.id}</dd>
            {wero.name && <dd className="inline text-muted"> ({wero.name})</dd>}
          </div>
          <div>
            <dt className="inline text-muted">{amountLabel}</dt>
            <dd className="inline font-semibold">{amount}</dd>
          </div>
          <div>
            <dt className="inline text-muted">{t("Message à indiquer : ", "Message to add: ")}</dt>
            <dd className="inline font-mono font-semibold">{order.reference}</dd>
          </div>
        </dl>
        <p className="mt-2 text-xs text-muted">
          {t(
            "Ouvre l'app de ta banque (ou l'app Wero), choisis Wero et envoie le montant à ce numéro.",
            "Open your banking app (or the Wero app), choose Wero and send the amount to this number.",
          )}
        </p>
      </>
    );
  }
  if (order.method === "paypal" && paypalEmail) {
    return (
      <>
        <dl className="space-y-1">
          <div>
            <dt className="inline text-muted">{t("Adresse PayPal : ", "PayPal address: ")}</dt>
            <dd className="inline break-all font-mono">{paypalEmail}</dd>
          </div>
          <div>
            <dt className="inline text-muted">{amountLabel}</dt>
            <dd className="inline font-semibold">{amount}</dd>
            {paid.currency === "GBP" && <dd className="inline text-muted">{t(" (en livres sterling, GBP)", " (in pounds, GBP)")}</dd>}
          </div>
          <div>
            <dt className="inline text-muted">{t("Message à indiquer : ", "Message to add: ")}</dt>
            <dd className="inline font-mono font-semibold">{order.reference}</dd>
          </div>
        </dl>
        {paid.currency === "GBP" && (
          <p className="mt-2 text-xs text-muted">{t("Envoie le montant en livres sterling (GBP).", "Send the amount in pounds (GBP).")}</p>
        )}
        <p role="note" className="mt-3 rounded-lg border border-amber-300/60 bg-amber-300/10 px-3 py-2 text-xs text-amber-100">
          <span className="font-semibold text-amber-300">{t("Important : ", "Important: ")}</span>
          {t(
            "dans PayPal, choisis « Envoyer de l'argent à des amis et proches » (paiement entre amis), pas « Biens et services ». Un paiement en Biens et services ne peut pas valider ta commande.",
            'in PayPal, choose "Sending to a friend" (Friends and Family), not "Goods and services". A Goods and services payment cannot confirm your order.',
          )}
        </p>
        <a
          href="https://www.paypal.com/myaccount/transfer/homepage/pay"
          target="_blank"
          rel="noopener noreferrer"
          className="mt-3 inline-flex items-center justify-center rounded-lg bg-primary px-4 py-2.5 text-sm font-medium text-black transition-colors hover:bg-neutral-200"
        >
          {t("Ouvrir PayPal", "Open PayPal")}
        </a>
      </>
    );
  }
  if (order.method === "transfer" && transfer) {
    return (
      <dl className="space-y-1">
        <div>
          <dt className="inline text-muted">{t("Bénéficiaire : ", "Account holder: ")}</dt>
          <dd className="inline">{transfer.holder}</dd>
        </div>
        <div>
          <dt className="inline text-muted">IBAN{t(" : ", ": ")}</dt>
          <dd className="inline break-all font-mono">{transfer.iban}</dd>
        </div>
        <div>
          <dt className="inline text-muted">{amountLabel}</dt>
          <dd className="inline font-semibold">{amount}</dd>
        </div>
        <div>
          <dt className="inline text-muted">{t("Libellé à indiquer : ", "Payment reference: ")}</dt>
          <dd className="inline font-mono font-semibold">{order.reference}</dd>
        </div>
      </dl>
    );
  }
  return null;
}
