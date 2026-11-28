"use server";

import { refresh } from "next/cache";
import { saveRates } from "@/lib/i18n-server";
import { requireAdmin } from "@/lib/session";

/** Taux de la livre (Admin → Commandes) : sert aux prix affichés en £ et aux montants des commandes en £. */
export async function saveGbpRate(raw: string): Promise<{ ok: true } | { error: string }> {
  await requireAdmin();
  const value = Number(String(raw).replace(",", "."));
  if (!Number.isFinite(value) || value < 0.5 || value > 1.5) return { error: "Indique un taux entre 0,5 et 1,5 (ex : 0,85 £ pour 1 €)." };
  await saveRates({ gbpPerEur: Math.round(value * 10000) / 10000 });
  refresh();
  return { ok: true };
}
