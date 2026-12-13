import { desktopUser } from "@/lib/desktop";
import { formatPriceShort as formatPrice, mediaUrl } from "@/lib/shop-format";
import { SHOP_URL } from "@/lib/sites";
import {
  formulaIncludes,
  lowestMonthlyCents,
  planPrice,
  planRegularPrice,
  planSalePrice,
  visibleFormulas,
  yearlySaving,
  type Formula,
  type Plan,
  type SubscriptionSettings,
} from "@/lib/subscription-plans";
import { getPublicSubscriptionSettings, getSubscription, getVstPlugins } from "@/lib/subscriptions";

// GET → l'offre d'abonnement pour l'app : formules, prix, plugins compris, essai gratuit.
// Sans connexion, l'offre seule ; connecté, en plus : l'essai est-il encore possible pour ce compte.

const pass = (s: SubscriptionSettings, f: Formula, plan: Plan) => {
  if (plan === "month" ? !f.monthEnabled : !f.yearEnabled) return null;
  const sale = planSalePrice(s, f, plan);
  return { price: formatPrice(planPrice(s, f, plan)), regular: sale ? formatPrice(planRegularPrice(f, plan)) : null };
};

export async function GET(request: Request) {
  const [settings, plugins, user] = await Promise.all([getPublicSubscriptionSettings(), getVstPlugins(), desktopUser(request)]);
  const formulas = visibleFormulas(settings).map((f) => {
    const included = plugins.filter((p) => formulaIncludes(f, p.id));
    const monthly = lowestMonthlyCents(settings, f);
    return {
      id: f.id,
      name: f.name,
      description: f.description,
      highlighted: f.highlighted,
      month: pass(settings, f, "month"),
      year: pass(settings, f, "year"),
      fromMonthly: monthly === null ? null : formatPrice(monthly),
      fromMonthlyCents: monthly,
      yearlySaving: yearlySaving(settings, f),
      pluginCount: included.length,
      productIds: included.map((p) => p.id),
      covers: included.filter((p) => p.coverFile).slice(0, 5).map((p) => `${SHOP_URL}${mediaUrl(p.coverFile!)}`),
    };
  });

  let trialAvailable = settings.enabled && settings.trialDays > 0;
  if (user && trialAvailable) {
    const sub = await getSubscription(user.id);
    trialAvailable = !sub.trialUsed && sub.periods.length === 0;
  }
  const trialFormula = formulas.find((f) => f.id === settings.trialFormulaId) ?? null;

  return Response.json(
    {
      enabled: settings.enabled,
      formulas,
      trial: settings.enabled && settings.trialDays > 0 && trialFormula ? { days: settings.trialDays, formulaId: trialFormula.id, formulaName: trialFormula.name, available: trialAvailable } : null,
      url: `${SHOP_URL}/abonnement`,
    },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
