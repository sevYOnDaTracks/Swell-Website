import { Suspense } from "react";
import { PackageOpen } from "lucide-react";
import { Navbar } from "@/components/landing/Navbar";
import { AnnouncementBar } from "@/components/home/AnnouncementBar";
import { Footer } from "@/components/landing/Footer";
import { ProductCard } from "@/components/shop/ProductCard";
import { ShopFilters } from "@/components/shop/ShopFilters";
import { T } from "@/components/i18n/Prefs";
import { getPrefs } from "@/lib/i18n-server";
import { makeT } from "@/lib/i18n";
import { pageMeta } from "@/lib/seo";
import { getShopProducts, parseFilters } from "@/lib/shop";
import { SHOP_URL } from "@/lib/sites";

// L'adresse canonique ignore les filtres (?genre=, ?type=...) : une seule page Boutique pour Google.
export async function generateMetadata() {
  const { lang } = await getPrefs();
  const t = makeT(lang);
  return pageMeta({
    url: `${SHOP_URL}/boutique`,
    title: t("Boutique — Swell", "Shop — Swell"),
    description: t("VST, drum kits, sample packs et presets pour beatmakers.", "VSTs, drum kits, sample packs and presets for beatmakers."),
    lang,
  });
}

export default function ShopPage({ searchParams }: PageProps<"/boutique">) {
  return (
    <>
      <AnnouncementBar />
      <Navbar />
      <main className="flex-1">
        <section className="relative overflow-hidden border-b border-white/5">
          <div className="relative mx-auto max-w-6xl px-4 pb-12 pt-16 sm:px-6">
            <p className="text-sm font-medium text-accent">
              <T fr="Boutique" en="Shop" />
            </p>
            <h1 className="mt-2 text-3xl font-bold tracking-tight sm:text-5xl">
              <T fr="VST, drum kits & sons" en="VSTs, drum kits & sounds" />
            </h1>
            <p className="mt-3 max-w-xl text-muted">
              <T fr="Des sons testés en vraie session, prêts à glisser dans ton DAW." en="Sounds tested in real sessions, ready to drop into your DAW." />
            </p>
          </div>
        </section>

        <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
          <Suspense fallback={<GridSkeleton />}>
            <ShopResults searchParams={searchParams} />
          </Suspense>
        </div>
      </main>
      <Footer />
    </>
  );
}

async function ShopResults({ searchParams }: Pick<PageProps<"/boutique">, "searchParams">) {
  const filters = parseFilters(await searchParams);
  const [{ items, genres, types, hasPlatforms, hasSales, total }, { lang }] = await Promise.all([getShopProducts(filters), getPrefs()]);
  const t = makeT(lang);

  if (total === 0) {
    return (
      <div className="flex flex-col items-center rounded-2xl border border-dashed border-white/10 px-6 py-20 text-center">
        <PackageOpen size={32} className="text-muted" />
        <p className="mt-4 font-medium">{t("La boutique ouvre très bientôt", "The shop opens very soon")}</p>
        <p className="mt-1 text-sm text-muted">{t("Les premiers VST et drum kits arrivent.", "The first VSTs and drum kits are on their way.")}</p>
      </div>
    );
  }

  return (
    <>
      <ShopFilters filters={filters} types={types} genres={genres} showPlatform={hasPlatforms} showSale={hasSales} />
      <p className="mt-6 text-sm text-muted">
        {items.length} {t("produit", "product")}
        {items.length > 1 ? "s" : ""}
      </p>
      {items.length === 0 ? (
        <p className="mt-4 rounded-2xl border border-dashed border-white/10 px-6 py-16 text-center text-sm text-muted">
          {t("Aucun produit ne correspond à ta recherche.", "No products match your search.")}
        </p>
      ) : (
        <div className="mt-4 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          {items.map((p) => (
            <ProductCard key={p.id} product={p} />
          ))}
        </div>
      )}
    </>
  );
}

function GridSkeleton() {
  return (
    <div className="animate-pulse">
      <div className="h-11 rounded-lg bg-white/5" />
      <div className="mt-10 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="aspect-[4/5] rounded-2xl bg-white/5" />
        ))}
      </div>
    </div>
  );
}
