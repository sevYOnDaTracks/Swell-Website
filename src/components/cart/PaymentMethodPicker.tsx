"use client";

import { Landmark } from "lucide-react";
import { usePrefs, useT } from "@/components/i18n/Prefs";
import { formatMinor, payCurrency, totalsIn } from "@/lib/money";
import { methodHint, methodLabel, type PayMethod } from "@/lib/payments";

// Pastilles aux couleurs de chaque moyen de paiement (texte, sans logo officiel).
function Badge({ method }: { method: PayMethod }) {
  if (method === "paypal")
    return <span className="rounded-md bg-white px-2 py-1 text-[13px] font-extrabold italic tracking-tight text-[#003087]">Pay<span className="text-[#009cde]">Pal</span></span>;
  if (method === "wero")
    return <span className="rounded-md bg-[#fff48d] px-2 py-1 text-[13px] font-extrabold tracking-tight text-black">wero</span>;
  if (method === "wave") return <span className="rounded-md bg-[#1dc8f2] px-2 py-1 text-[13px] font-extrabold tracking-tight text-[#0b2a5b]">wave</span>;
  if (method === "orange_money")
    return (
      <span className="flex items-center gap-1.5">
        <span className="h-5 w-5 rounded-[4px] bg-[#ff7900]" aria-hidden />
        <span className="text-[13px] font-bold">Orange Money</span>
      </span>
    );
  return <Landmark size={20} />;
}

type Promo = { kind: string; value: number; discountCents: number } | null;

/**
 * Choix du moyen de paiement, en cartes côte à côte.
 * Avec lineCents (prix en euros des articles) et promo, chaque carte montre le montant exact à payer
 * dans la devise de ce moyen (payCurrency) : même calcul que le serveur (src/lib/order-currency.ts).
 * Sans lineCents (anciens appels : réservations, abonnement), comportement d'avant : FCFA en mobile money, aide sinon.
 */
export function PaymentMethodPicker({
  methods,
  value,
  onChange,
  totalCents,
  lineCents,
  promo = null,
  legend,
}: {
  methods: PayMethod[];
  value: PayMethod | null;
  onChange: (m: PayMethod) => void;
  totalCents: number;
  lineCents?: number[];
  promo?: Promo;
  legend?: string;
}) {
  const { lang, currency, rates } = usePrefs();
  const t = useT();
  const amountFor = (m: PayMethod) => {
    const cur = payCurrency(m, currency);
    return formatMinor(totalsIn(lineCents ?? [totalCents], lineCents ? promo : null, cur, rates).total, cur, lang);
  };
  return (
    <fieldset className="mt-5">
      <legend className="text-sm font-medium">{legend ?? t("Payer avec", "Pay with")}</legend>
      <div role="radiogroup" className="mt-2 grid grid-cols-2 gap-2">
        {methods.map((m) => {
          const selected = value === m;
          const mobile = m === "wave" || m === "orange_money";
          return (
            <button
              key={m}
              type="button"
              role="radio"
              aria-checked={selected}
              aria-label={methodLabel(m, lang)}
              onClick={() => onChange(m)}
              className={`relative flex min-h-[84px] flex-col items-start justify-between gap-2 rounded-xl border p-3 text-left transition-colors ${
                selected ? "border-white bg-white/10" : "border-white/10 bg-background/40 hover:border-white/30"
              }`}
            >
              <span
                aria-hidden
                className={`absolute top-3 right-3 flex h-4 w-4 items-center justify-center rounded-full border ${selected ? "border-white" : "border-white/30"}`}
              >
                {selected && <span className="h-2 w-2 rounded-full bg-white" />}
              </span>
              <Badge method={m} />
              {lineCents ? (
                <span className="text-xs text-muted">
                  <span className="block font-medium text-foreground/90 tabular-nums">{amountFor(m)}</span>
                  {methodHint(m, lang)}
                </span>
              ) : (
                <span className="text-xs text-muted">{mobile ? amountFor(m) : methodHint(m, lang)}</span>
              )}
            </button>
          );
        })}
      </div>
      {value === "paypal" && methods.includes("paypal") && (
        <p role="note" className="mt-2 rounded-lg border border-amber-300/60 bg-amber-300/10 px-3 py-2 text-xs text-amber-100">
          <span className="font-semibold text-amber-300">{t("Important : ", "Important: ")}</span>
          {t(
            "dans PayPal, choisis « Envoyer de l'argent à des amis et proches » (paiement entre amis), pas « Biens et services ». Un paiement en Biens et services ne peut pas valider ta commande.",
            'in PayPal, choose "Sending to a friend" (Friends and Family), not "Goods and services". A Goods and services payment cannot confirm your order.',
          )}
        </p>
      )}
    </fieldset>
  );
}
