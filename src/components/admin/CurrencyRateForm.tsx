"use client";

import { useState, useTransition } from "react";
import { saveGbpRate } from "@/app/actions/currency";
import { DEFAULT_RATES, formatMinor, priceIn } from "@/lib/money";

/**
 * Taux de la livre pour les visiteurs du Royaume-Uni. Les prix en £ sont arrondis en ,99
 * (29 € → 24,99 £ à 0,85, au ,99 le plus proche). Les commandes déjà passées gardent leur montant.
 */
export function CurrencyRateForm({ gbpPerEur }: { gbpPerEur: number }) {
  const [value, setValue] = useState(String(gbpPerEur).replace(".", ","));
  const [message, setMessage] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const rate = Number(value.replace(",", "."));
  const preview = Number.isFinite(rate) && rate > 0 ? { gbpPerEur: rate } : DEFAULT_RATES;

  return (
    <details className="mb-5 rounded-xl border border-white/10 px-4 py-3 text-sm">
      <summary className="cursor-pointer font-medium">
        Devises · 1 € = {String(gbpPerEur).replace(".", ",")} £ <span className="font-normal text-muted">(FCFA : taux fixe 655,957)</span>
      </summary>
      <form
        className="mt-3 flex flex-wrap items-end gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          setMessage(null);
          start(async () => {
            const result = await saveGbpRate(value);
            setMessage("error" in result ? result.error : "Taux enregistré.");
          });
        }}
      >
        <label className="block">
          <span className="text-xs text-muted">Livres pour 1 €</span>
          <input
            value={value}
            onChange={(e) => setValue(e.target.value)}
            inputMode="decimal"
            className="mt-1 block w-28 rounded-lg border border-white/10 bg-background/60 px-3 py-2 outline-none focus:border-white/50"
          />
        </label>
        <button type="submit" disabled={pending} className="rounded-lg bg-primary px-4 py-2 font-medium text-black hover:bg-neutral-200 disabled:opacity-50">
          Enregistrer
        </button>
        <p className="text-xs text-muted">
          Exemples : 19 € → {formatMinor(priceIn(1900, "GBP", preview), "GBP", "fr")} · 29 € → {formatMinor(priceIn(2900, "GBP", preview), "GBP", "fr")} · 49 € →{" "}
          {formatMinor(priceIn(4900, "GBP", preview), "GBP", "fr")}
        </p>
        {message && <p className="w-full text-xs text-muted">{message}</p>}
      </form>
    </details>
  );
}
