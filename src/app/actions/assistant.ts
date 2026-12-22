"use server";

import { getSearchCatalog } from "@/app/actions/search";
import type { AssistantContext } from "@/lib/assistant";
import { getPaymentOptions } from "@/lib/orders";
import { currentSite } from "@/lib/site-server";
import { getSupportSettings } from "@/lib/support";

/**
 * Ce que la bulle d'aide doit savoir, chargé à sa première ouverture : le site, le catalogue publié
 * (le même que la recherche du haut), les moyens de paiement ouverts (oui / non, jamais les coordonnées)
 * et le numéro WhatsApp du support.
 */
export async function getAssistantContext(): Promise<AssistantContext> {
  const site = await currentSite();
  const [catalog, settings] = await Promise.all([getSearchCatalog(site), getSupportSettings()]);
  return {
    site,
    whatsapp: settings.whatsapp.replace(/[^\d]/g, ""),
    payments: getPaymentOptions(),
    catalog,
  };
}
