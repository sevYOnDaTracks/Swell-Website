"use client";

import { useState, useTransition } from "react";
import { cancelMyOrder } from "@/app/actions/orders";
import { useT } from "@/components/i18n/Prefs";

const button =
  "rounded-lg border border-white/10 px-3 py-2 text-sm transition-colors hover:bg-white/10 disabled:opacity-40";

/** Annulation d'une commande en attente, avec une confirmation affichée dans la page. */
export function CancelOrderButton({ orderId, reference }: { orderId: string; reference: string }) {
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const t = useT();

  if (!confirming) {
    return (
      <button type="button" onClick={() => setConfirming(true)} className={button}>
        {t("Annuler la commande", "Cancel order")}
      </button>
    );
  }

  return (
    <div role="alertdialog" aria-labelledby={`cancel-${orderId}`} className="w-full rounded-xl border border-white/20 bg-background/60 p-4">
      <p id={`cancel-${orderId}`} className="text-sm font-medium">
        {t(`Annuler la commande ${reference} ?`, `Cancel order ${reference}?`)}
      </p>
      <p className="mt-1 text-xs text-muted">
        {t(
          "Elle restera dans ton historique comme annulée. Si tu as déjà envoyé le paiement, n'annule pas : il sera vérifié et tes fichiers apparaîtront ici.",
          "It'll stay in your history as cancelled. If you've already sent the payment, don't cancel: it'll be checked and your files will show up here.",
        )}
      </p>
      {error && <p className="mt-2 text-xs text-red-300">{error}</p>}
      <div className="mt-3 flex flex-wrap gap-2">
        <button
          type="button"
          disabled={pending}
          onClick={() =>
            start(async () => {
              const result = await cancelMyOrder(orderId);
              if ("error" in result) setError(result.error);
            })
          }
          className="rounded-lg bg-primary px-3 py-2 text-sm font-medium text-black transition-colors hover:bg-neutral-200 disabled:opacity-40"
        >
          {pending ? t("Annulation…", "Cancelling…") : t("Oui, annuler", "Yes, cancel")}
        </button>
        <button type="button" disabled={pending} onClick={() => setConfirming(false)} className={button}>
          {t("Garder la commande", "Keep the order")}
        </button>
      </div>
    </div>
  );
}
