import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Money } from "@/components/i18n/Prefs";
import { getLang } from "@/lib/i18n-server";
import { makeT } from "@/lib/i18n";
import { getSubscribablePlugins } from "@/lib/shop";
import { mediaUrl } from "@/lib/shop-format";
import { enabledPlans, findFormula, formulaIncludes, planPrice, planRegularPrice, planSalePrice, planShort, visibleFormulas } from "@/lib/subscription-plans";
import { getPublicSubscriptionSettings } from "@/lib/subscriptions";

/**
 * Abonnements sur l'accueil, en court : une carte par formule (prix, nombre de plugins, valeur à l'unité).
 * La liste complète des plugins est sur /abonnement. Rien tant que c'est fermé.
 */
export async function HomeSubscriptions() {
  const settings = await getPublicSubscriptionSettings();
  const formulas = visibleFormulas(settings);
  if (!settings.enabled || formulas.length === 0) return null;
  const [plugins, lang] = await Promise.all([getSubscribablePlugins(), getLang()]);
  const t = makeT(lang);
  const trial = settings.trialDays > 0 ? findFormula(settings, settings.trialFormulaId) : null;
  const perks = [
    trial ? t(`${settings.trialDays} jours gratuits sur ${trial.name}`, `${settings.trialDays} days free on ${trial.name}`) : null,
    t("un rappel avant la fin", "a reminder before it ends"),
    t("pas de prélèvement automatique", "no automatic payments"),
  ].filter((p) => p !== null);

  return (
    <section id="abonnements" className="scroll-mt-20 border-t border-white/5 py-20 sm:py-24">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="text-3xl font-semibold tracking-tight sm:text-4xl">{t("Tous les plugins, sans tout acheter", "Every plugin, without buying them all")}</h2>
            <p className="mt-2 text-muted">{perks.join(" · ").replace(/^./, (c) => c.toUpperCase())}.</p>
          </div>
          <Link href="/abonnement" className="inline-flex items-center gap-1.5 text-sm font-medium underline-offset-4 hover:underline">
            {t("Comparer les formules", "Compare plans")} <ArrowRight size={15} />
          </Link>
        </div>

        <div className={`mt-10 grid gap-4 ${formulas.length >= 3 ? "md:grid-cols-3" : formulas.length === 2 ? "md:grid-cols-2" : "max-w-md"}`}>
          {formulas.map((f) => {
            const plan = f.monthEnabled ? "month" : (enabledPlans(f)[0] ?? "month");
            const cents = planPrice(settings, f, plan);
            const regular = planSalePrice(settings, f, plan) ? planRegularPrice(f, plan) : null;
            const included = plugins.filter((p) => formulaIncludes(f, p.id));
            const value = included.reduce((sum, p) => sum + p.priceCents, 0);
            const covers = included.filter((p) => p.coverFile).slice(0, 4);
            const inv = f.highlighted;
            const muted = inv ? "text-black/60" : "text-muted";
            return (
              <article key={f.id} className={`flex flex-col rounded-2xl border p-6 ${inv ? "border-white bg-primary text-black" : "border-white/10 bg-surface"}`}>
                <div className="flex items-center justify-between gap-3">
                  <h3 className="text-xl font-semibold">{f.name}</h3>
                  {inv && <span className="rounded-full bg-black px-2.5 py-0.5 text-xs font-semibold text-white">{t("Le plus choisi", "Most popular")}</span>}
                </div>
                {f.description && <p className={`mt-1 text-sm ${muted}`}>{f.description}</p>}
                <p className="mt-5 flex flex-wrap items-baseline gap-x-2">
                  <span className="text-4xl font-bold tracking-tight tabular-nums">
                    <Money cents={cents} />
                  </span>
                  <span className={muted}>/ {planShort(plan, lang)}</span>
                  {regular && (
                    <s className={`text-sm ${muted}`}>
                      <Money cents={regular} />
                    </s>
                  )}
                </p>
                <div className="mt-5 flex items-center gap-3">
                  <div className="flex -space-x-2.5">
                    {covers.map((p) => (
                      <span key={p.id} className={`relative size-9 overflow-hidden rounded-full border-2 ${inv ? "border-white" : "border-surface"}`}>
                        <Image src={mediaUrl(p.coverFile!)} alt="" fill sizes="36px" unoptimized className="object-cover" />
                      </span>
                    ))}
                  </div>
                  <p className="text-sm leading-snug">
                    <span className="font-semibold">{t(`${included.length} plugins compris`, `${included.length} plugins included`)}</span>
                    {value > cents && (
                      <span className={`block ${muted}`}>
                        {t("Valeur à l'unité :", "Bought separately:")} <Money cents={value} short />
                      </span>
                    )}
                  </p>
                </div>
                <div className="flex-1" />
                <Link
                  href="/abonnement#formules"
                  className={`mt-6 inline-flex items-center justify-center gap-2 rounded-xl px-5 py-3 font-semibold transition-colors ${
                    inv ? "bg-black text-white hover:bg-neutral-800" : "border border-white/15 hover:bg-white/5"
                  }`}
                >
                  {t("Choisir", "Choose")} {f.name} <ArrowRight size={16} />
                </Link>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
