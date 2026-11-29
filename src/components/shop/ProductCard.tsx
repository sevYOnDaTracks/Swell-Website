import Image from "next/image";
import Link from "next/link";
import { AudioLines, Drum, Package, Piano, SlidersVertical } from "lucide-react";
import type { ProductType } from "@/db/schema";
import { QuickAddButton } from "@/components/cart/QuickAddButton";
import { T } from "@/components/i18n/Prefs";
import { mediaUrl, PLATFORMS, productPath, productTypeLabels, productTypeLabelsEn } from "@/lib/shop-format";
import { PreviewButton } from "./PreviewButton";
import { PriceTag } from "./PriceTag";

export const TYPE_ICONS: Record<ProductType, typeof Drum> = {
  vst: Piano,
  drumkit: Drum,
  samplepack: Package,
  preset: SlidersVertical,
  instrumental: AudioLines,
};

type CardProduct = {
  id?: string;
  slug: string;
  name: string;
  type: ProductType;
  shortDescription: string;
  shortDescriptionEn?: string | null;
  priceCents: number;
  // Prix barré (promo en cours) : priceCents est alors le prix promo.
  compareAtCents?: number | null;
  coverFile: string | null;
  previewFile: string | null;
  platforms?: string[];
  // Sans fichier à livrer, le produit n'est pas encore en vente : pas d'ajout rapide.
  downloadFile?: string | null;
};

export function ProductCover({ product, sizes, eager }: { product: CardProduct; sizes: string; eager?: boolean }) {
  const Icon = TYPE_ICONS[product.type];
  return product.coverFile ? (
    <Image src={mediaUrl(product.coverFile)} alt={product.name} fill sizes={sizes} unoptimized loading={eager ? "eager" : "lazy"} className="object-cover" />
  ) : (
    <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-white/10 via-surface-2 to-white/[0.02]">
      <Icon size={44} className="text-white/70" />
    </div>
  );
}

/** Plateforme unique d'un produit (« Mac »), ou null s'il tourne sur les deux ou si rien n'est indiqué. */
function onlyPlatform(platforms: readonly string[] | undefined) {
  const known = PLATFORMS.filter((p) => platforms?.includes(p.value));
  return known.length === 1 ? known[0].short : null;
}

export function ProductCard({ product }: { product: CardProduct }) {
  // Un badge de plateforme seulement quand il apprend quelque chose : un produit Windows et Mac n'en a pas.
  const onlyOn = onlyPlatform(product.platforms);
  // Comme localizedProduct : l'anglais quand il est rempli, sinon le français.
  const shortEn = product.shortDescriptionEn?.trim() || product.shortDescription;
  return (
    <Link
      href={productPath(product)}
      className="group overflow-hidden rounded-2xl border border-white/5 bg-surface transition-colors hover:border-white/25"
    >
      <div className="relative aspect-square overflow-hidden">
        <div className="relative h-full w-full transition-transform duration-500 group-hover:scale-[1.03]">
          <ProductCover product={product} sizes="(min-width: 1024px) 25vw, 50vw" />
        </div>
        <div className="absolute right-2 top-2 flex flex-wrap justify-end gap-1 sm:right-3 sm:top-3 sm:gap-1.5">
          <span className="rounded-full bg-black/60 px-2 py-0.5 text-[11px] sm:px-2.5 sm:py-1 sm:text-xs text-white/90 backdrop-blur">
            <T fr={productTypeLabels[product.type]} en={productTypeLabelsEn[product.type]} />
          </span>
          {onlyOn && (
            <span className="rounded-full bg-white px-1.5 py-0.5 text-[11px] font-medium sm:px-2 sm:py-1 sm:text-xs text-black">
              <T fr={`${onlyOn} uniquement`} en={`${onlyOn} only`} />
            </span>
          )}
        </div>
        {product.id && product.downloadFile && (
          <div className="absolute bottom-2 left-2 sm:bottom-3 sm:left-3">
            <QuickAddButton productId={product.id} name={product.name} />
          </div>
        )}
        {product.previewFile && (
          <div className="absolute bottom-2 right-2 sm:bottom-3 sm:right-3">
            <PreviewButton src={mediaUrl(product.previewFile)} label={product.name} />
          </div>
        )}
      </div>
      {/* Deux cartes par ligne sur téléphone : le prix passe sous le nom. */}
      <div
        className={`flex flex-col gap-1 p-3 sm:p-4 ${product.compareAtCents ? "sm:gap-2" : "sm:flex-row sm:items-start sm:justify-between sm:gap-3"}`}
      >
        <div className="min-w-0">
          <h3 className="truncate text-sm font-semibold sm:text-base">{product.name}</h3>
          {product.shortDescription && (
            <p className="mt-1 line-clamp-2 text-xs text-muted sm:text-sm">
              <T fr={product.shortDescription} en={shortEn} />
            </p>
          )}
        </div>
        <PriceTag priceCents={product.priceCents} compareAtCents={product.compareAtCents} className="shrink-0" />
      </div>
    </Link>
  );
}
