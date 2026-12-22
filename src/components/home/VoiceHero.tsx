import Image from "next/image";
import Link from "next/link";
import { getT } from "@/lib/i18n-server";
import { getPublishedProducts } from "@/lib/shop";
import { productPath } from "@/lib/shop-format";
import { VoiceDemo } from "./VoiceDemo";

/** Premier écran de l'accueil : on entend ce que fait un plugin avant de lire quoi que ce soit. */
export async function VoiceHero() {
  const [t, products] = await Promise.all([getT(), getPublishedProducts()]);
  const lead = products.find((p) => p.slug === "swell-lead");
  const picture = (
    <Image
      src="/accueil/swell-lead.webp"
      alt={t("Interface de Swell Lead : un grand bouton Compression, un réglage Gate et un réglage Gain", "Swell Lead interface: one large Compression knob, a Gate control and a Gain control")}
      width={1360}
      height={1000}
      priority
      sizes="(min-width: 1152px) 540px, (min-width: 1024px) 46vw, 92vw"
      className="ml-auto h-auto w-full rounded-2xl shadow-[0_50px_110px_-30px_rgba(150,30,80,0.55)] lg:max-w-[62svh]"
    />
  );

  return (
    <section aria-label={t("Écouter Swell Lead", "Hear Swell Lead")} className="overflow-hidden border-b border-white/5">
      <VoiceDemo
        plugin={lead ? <Link href={productPath(lead)} className="block rounded-2xl">{picture}</Link> : picture}
        note={
          <p>
            {t("Compression 60 %, volume non égalisé. Voix\u00a0: ", "Compression 60%, volume not matched. Voice: ")}
            <a href="https://ccmixter.org/files/donnieozone/46692" target="_blank" rel="noopener" className="underline underline-offset-3 hover:text-foreground">
              {t("« City Life (Pella) » par donnieozone", "“City Life (Pella)” by donnieozone")}
            </a>
            {", "}
            <a href="https://creativecommons.org/licenses/by/3.0/" target="_blank" rel="noopener" className="underline underline-offset-3 hover:text-foreground">
              CC BY 3.0
            </a>
            {t(", traitée avec Swell Lead.", ", processed with Swell Lead.")}
          </p>
        }
      >
        <h2 className="font-condensed text-[min(19vw,8.5rem)] leading-[0.88] uppercase lg:text-[clamp(4.9rem,8.6vw,7.7rem)] [@media(min-width:1024px)_and_(max-height:760px)]:text-[5.6rem]">
          {t("Ta voix", "Your voice,")}
          <br />
          <span className="whitespace-nowrap">{t("passe devant.", "up front.")}</span>
        </h2>
        <p className="mt-4 max-w-lg text-lg leading-relaxed text-pretty text-foreground/85 lg:mt-5">
          {t(
            "Des plugins simples pour tes voix et tes prods. Écoute la même prise, sans puis avec Swell Lead.",
            "Simple plugins for your vocals and beats. Hear the same take, without then with Swell Lead.",
          )}
        </p>
        <Link
          href="/boutique?type=vst"
          className="mt-5 flex min-h-13 items-center justify-center rounded-md bg-primary px-6 font-medium text-black transition-colors hover:bg-neutral-200 sm:inline-flex lg:mt-6"
        >
          {t("Voir les plugins", "See the plugins")}
        </Link>
      </VoiceDemo>
    </section>
  );
}
