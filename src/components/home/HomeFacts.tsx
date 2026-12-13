import { Check } from "lucide-react";
import { getT } from "@/lib/i18n-server";
import { getPublishedProducts } from "@/lib/shop";
import { findFormula } from "@/lib/subscription-plans";
import { getPublicSubscriptionSettings } from "@/lib/subscriptions";

// Formats livrés : VST3 (Windows et Mac) et AU (Mac) ; Standalone seulement pour les instruments. Pas d'AAX, donc pas de Pro Tools.
const DAWS = ["FL Studio", "Ableton Live", "Logic Pro", "Studio One", "Cubase", "Reaper"];

/** Bande sous le premier écran : ce qu'on achète, en faits vérifiables (calculés, rien d'inventé). */
export async function HomeFacts() {
  const [t, products, sub] = await Promise.all([getT(), getPublishedProducts(), getPublicSubscriptionSettings()]);
  const plugins = products.filter((p) => p.type === "vst").length;
  const trial = sub.enabled && sub.trialDays > 0 ? findFormula(sub, sub.trialFormulaId) : null;
  const facts = [
    t(`${plugins} plugins`, `${plugins} plugins`),
    "VST3 · AU",
    t("Mac (Apple Silicon et Intel) et Windows", "Mac (Apple Silicon and Intel) and Windows"),
    trial ? t(`${sub.trialDays} jours d'essai gratuit sur ${trial.name}`, `${sub.trialDays}-day free trial on ${trial.name}`) : null,
  ].filter((f) => f !== null);

  return (
    <section aria-label={t("En bref", "At a glance")} className="border-b border-white/5">
      <div className="mx-auto max-w-6xl px-4 py-7 sm:px-6">
        <ul className="flex flex-wrap items-center justify-center gap-x-8 gap-y-2.5 text-sm text-foreground/85">
          {facts.map((f) => (
            <li key={f} className="flex items-center gap-2">
              <Check size={15} className="shrink-0 text-muted" />
              {f}
            </li>
          ))}
        </ul>
        <p className="mt-3 text-center text-xs text-muted">
          {t("Fonctionne dans", "Works in")} {DAWS.join(", ")}
        </p>
      </div>
    </section>
  );
}
