import { makeT, type Lang } from "@/lib/i18n";
import { DEMO_LICENSES, demoSettings, demoSounds, type ProductDemo } from "@/lib/product-demo";
import { DemoPlayer } from "./DemoPlayer";

const link = "underline underline-offset-3 hover:text-foreground";

/** La démo à montrer sur la fiche, ou null (rien d'envoyé, ou démo masquée). */
export function visibleDemo(slug: string, saved: ProductDemo | null) {
  const demo = demoSettings(slug, saved);
  const sounds = demo?.enabled ? demoSounds(slug, demo) : null;
  return demo && sounds ? { ...demo, sounds } : null;
}

/** Fiche d'un plugin : le même passage sans puis avec lui, juste avant le prix. */
export function ProductDemoBlock({ demo, name, lang }: { demo: NonNullable<ReturnType<typeof visibleDemo>>; name: string; lang: Lang }) {
  const t = makeT(lang);
  const pick = (key: keyof ProductDemo["en"]) => (lang === "en" && demo.en[key]) || demo[key];
  const [note, credit, license] = [pick("note"), pick("credit"), DEMO_LICENSES[demo.license]];

  return (
    <section aria-labelledby="demo" className="mt-6 rounded-2xl border border-white/10 bg-surface p-5">
      <h2 id="demo" className="mb-4 font-medium">
        {t("Écoute la différence", "Hear the difference")}
      </h2>
      <DemoPlayer raw={demo.sounds.raw} wet={demo.sounds.wet} duration={demo.sounds.duration} color={demo.color} rawLabel={pick("rawLabel")} plugin={name}>
        {(note || credit) && (
          <p>
            {note}
            {credit && (
              <>
                {note && " "}
                {t("Son\u00a0: ", "Sound: ")}
                {demo.creditUrl ? (
                  <a href={demo.creditUrl} target="_blank" rel="noopener" className={link}>
                    {credit}
                  </a>
                ) : (
                  credit
                )}
                {license && (
                  <>
                    {", "}
                    <a href={license.url} target="_blank" rel="noopener" className={link}>
                      {license.label}
                    </a>
                    {t(`, traité avec ${name}`, `, processed with ${name}`)}
                  </>
                )}
                .
              </>
            )}
          </p>
        )}
      </DemoPlayer>
    </section>
  );
}
