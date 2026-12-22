import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Money } from "@/components/i18n/Prefs";
import { ProductCover } from "@/components/shop/ProductCard";
import { PreviewButton } from "@/components/shop/PreviewButton";
import { PriceTag } from "@/components/shop/PriceTag";
import { getPublicHomeSettings } from "@/lib/home";
import { getLang } from "@/lib/i18n-server";
import { makeT } from "@/lib/i18n";
import { getPublishedProducts } from "@/lib/shop";
import { localizedProduct, mediaUrl, productPath } from "@/lib/shop-format";

type Item = Awaited<ReturnType<typeof getPublishedProducts>>[number];

/**
 * La seule grille de l'accueil : les nouveautés choisies dans Admin → Accueil, puis les plugins qu'on peut écouter,
 * puis les mis en avant et les derniers sortis. Huit produits, chacun une fois.
 */
export async function HomePlugins() {
  const [home, all, lang] = await Promise.all([getPublicHomeSettings(), getPublishedProducts(), getLang()]);
  const t = makeT(lang);
  const shop = all.filter((p) => p.type !== "instrumental");
  const picked = home.newProductIds.flatMap((id) => shop.filter((p) => p.id === id));
  const order = [...picked, ...shop.filter((p) => p.type === "vst" && p.previewFile), ...shop.filter((p) => p.featured), ...shop];
  const seen = new Set<string>();
  const items = order.filter((p) => !seen.has(p.id) && seen.add(p.id)).slice(0, 8).map((p) => localizedProduct(p, lang));
  if (items.length === 0) return null;
  const listen = items.filter((p) => p.previewFile).length >= 4;

  return (
    <section id="plugins" className="scroll-mt-20 py-20 sm:py-24">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="text-3xl font-semibold tracking-tight sm:text-4xl">{listen ? t("Écoute avant d'acheter", "Listen before you buy") : t("Les plugins Swell", "Swell plugins")}</h2>
            <p className="mt-2 text-muted">
              {listen
                ? t("Appuie sur lecture : l'extrait joue ici, sans rien installer.", "Press play: the demo plays right here, nothing to install.")
                : t("Instruments, effets voix et mix, pensés pour les beatmakers.", "Instruments, vocal and mix effects, made for beatmakers.")}
            </p>
          </div>
          <Link href="/boutique" className="inline-flex items-center gap-1.5 text-sm font-medium underline-offset-4 hover:underline">
            {t("Toute la boutique", "Whole shop")} <ArrowRight size={15} />
          </Link>
        </div>
        <div className="mt-10 grid grid-cols-2 gap-x-4 gap-y-9 sm:gap-x-5 lg:grid-cols-4">
          {items.map((p) => (
            <PluginTile key={p.id} product={p} free={t("Gratuit", "Free")} />
          ))}
        </div>
      </div>
    </section>
  );
}

// Sur la tuile, on garde l'essentiel de la description : ce qui précède « : » (le détail est sur la fiche).
const tileText = (s: string) => s.split(/\s*:\s|\.\s/)[0].replace(/\.$/, "");

function PluginTile({ product: p, free }: { product: Item; free: string }) {
  return (
    <Link href={productPath(p)} className="group block min-w-0">
      <div className="relative aspect-square overflow-hidden rounded-2xl border border-white/5 bg-surface">
        <div className="relative h-full w-full transition-transform duration-500 group-hover:scale-[1.03]">
          <ProductCover product={p} sizes="(min-width: 1024px) 25vw, 50vw" />
        </div>
        {p.previewFile && (
          <div className="absolute right-3 bottom-3">
            <PreviewButton src={mediaUrl(p.previewFile)} label={p.name} />
          </div>
        )}
      </div>
      {/* Deux tuiles par ligne sur téléphone : le prix passe sous le nom. « Swell » est déjà sur le visuel. */}
      <div className="mt-3 flex flex-col gap-0.5 sm:flex-row sm:items-baseline sm:justify-between sm:gap-3">
        <h3 className="truncate font-medium underline-offset-4 group-hover:underline" title={p.name}>
          {p.name.replace(/^Swell\s+/, "")}
        </h3>
        <span className="shrink-0 text-sm text-muted tabular-nums">
          {p.compareAtCents ? <PriceTag priceCents={p.priceCents} compareAtCents={p.compareAtCents} /> : p.priceCents === 0 ? free : <Money cents={p.priceCents} />}
        </span>
      </div>
      {p.shortDescription && <p className="mt-0.5 line-clamp-2 text-sm text-muted">{tileText(p.shortDescription)}</p>}
    </Link>
  );
}
