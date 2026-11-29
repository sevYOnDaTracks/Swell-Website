import { Plus } from "lucide-react";
import { T } from "@/components/i18n/Prefs";
import { faq as mixFaq, type FaqItem } from "@/lib/content";
import { SectionHeading } from "./SectionHeading";

/** FAQ. Traduite quand les questions ont leur version anglaise (boutique) ; celle du site mix reste en français. */
export function Faq({ items = mixFaq }: { items?: FaqItem[] }) {
  const translated = items.some((i) => i.qEn);
  return (
    <section id="faq" className="scroll-mt-20 py-24">
      <div className="mx-auto max-w-3xl px-4 sm:px-6">
        <SectionHeading eyebrow="FAQ" title={translated ? <T fr="Questions fréquentes" en="Common questions" /> : "Questions fréquentes"} />

        <div className="mt-12 divide-y divide-white/5 rounded-2xl border border-white/5 bg-surface">
          {items.map((item) => (
            <details key={item.q} className="group px-6 py-5">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-medium [&::-webkit-details-marker]:hidden">
                {item.qEn ? <T fr={item.q} en={item.qEn} /> : item.q}
                <Plus size={18} className="shrink-0 text-muted transition-transform group-open:rotate-45" />
              </summary>
              <p className="mt-3 text-sm leading-relaxed text-muted">{item.aEn ? <T fr={item.a} en={item.aEn} /> : item.a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
