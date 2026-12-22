import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { ArrowLeft, BookOpen, Crown, Gauge, Monitor } from "lucide-react";
import { AddToCartButton } from "@/components/cart/AddToCartButton";
import { FreeDownloadButton } from "@/components/shop/FreeDownloadButton";
import { Navbar } from "@/components/landing/Navbar";
import { AnnouncementBar } from "@/components/home/AnnouncementBar";
import { Footer } from "@/components/landing/Footer";
import { CollapsibleDescription } from "@/components/shop/CollapsibleDescription";
import { ProductGallery } from "@/components/shop/ProductGallery";
import { ProductDemoBlock, visibleDemo } from "@/components/shop/ProductDemoBlock";
import { PreviewButton } from "@/components/shop/PreviewButton";
import { TrialButton } from "@/components/shop/TrialButton";
import { PriceTag } from "@/components/shop/PriceTag";
import { ProductReviews, RatingSummaryLink } from "@/components/reviews/ProductReviews";
import { JsonLd } from "@/components/JsonLd";
import { pageMeta, productJsonLd, productUrl } from "@/lib/seo";
import { getProductBySlug } from "@/lib/shop";
import { cheapestFormulaFor, findFormula, formulaIncludes } from "@/lib/subscription-plans";
import { getPublicSubscriptionSettings } from "@/lib/subscriptions";
import { fileFormat, formatBytes, formatLabel, isInstrumental, localizedProduct, mediaUrl, platformLabel, productPath, productTypeLabel } from "@/lib/shop-format";
import { makeT, type Lang } from "@/lib/i18n";
import { getLang, getPrefs } from "@/lib/i18n-server";
import { formatMoney } from "@/lib/money";
import { MIX_URL, SHOP_URL, type Site } from "@/lib/sites";

// Fiche produit, partagée par swell-audio.fr/boutique/<slug> (plugins, sons)
// et mix.swell-audio.fr/instrumentales/<slug> (instrumentales).

const saleEndFormat = (lang: Lang) =>
  new Intl.DateTimeFormat(lang === "en" ? "en-GB" : "fr-FR", { day: "numeric", month: "long", timeZone: "Europe/Paris" });

/** Taille de fichier dans la langue du visiteur (« 12,5 Mo » / « 12.5 MB »). */
const fileSize = (bytes: number, lang: Lang) =>
  lang === "en" ? formatBytes(bytes).replace(",", ".").replace(/ ([KMG])o$/, " $1B") : formatBytes(bytes);

export async function productMetadata(slug: string) {
  const [found, lang] = await Promise.all([getProductBySlug(slug), getLang()]);
  const t = makeT(lang);
  if (!found) return { title: t("Produit introuvable — Swell", "Product not found — Swell"), robots: { index: false } };
  const product = localizedProduct(found, lang);
  return pageMeta({
    url: productUrl(product),
    title: `${product.name} — Swell`,
    description: product.shortDescription || undefined,
    image: product.coverFile ? `${SHOP_URL}${mediaUrl(product.coverFile)}` : undefined,
    lang,
  });
}

export function ProductPage({ slug, site }: { slug: Promise<string>; site: Site }) {
  return (
    <>
      {site === "shop" && <AnnouncementBar />}
      <Navbar site={site} />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-10 sm:px-6">
        <Suspense fallback={<div className="mt-6 aspect-[2/1] animate-pulse rounded-2xl bg-white/5" />}>
          <ResolvedDetail slug={slug} site={site} />
        </Suspense>
      </main>
      <Footer site={site} />
    </>
  );
}

/** Rappel de l'abonnement sur la fiche d'un plugin, quand il est ouvert. */
async function AllAccessNote({ productId }: { productId: string }) {
  const [settings, prefs] = await Promise.all([getPublicSubscriptionSettings(), getPrefs()]);
  const t = makeT(prefs.lang);
  // La formule la moins chère qui comprend ce plugin.
  const best = settings.enabled ? cheapestFormulaFor(settings, productId) : null;
  if (!best) return null;
  return (
    <Link
      href="/abonnement"
      className="mt-4 flex items-center gap-3 rounded-xl border border-white/10 bg-background/40 px-4 py-3 text-sm transition-colors hover:border-white/30"
    >
      <Crown size={18} className="shrink-0" />
      <span>
        {t("Inclus dans l'abonnement", "Included in the")} <strong>{best.formula.name}</strong>
        {t("", " subscription")}
        {best.formula.allPlugins ? t(" avec tous les plugins Swell", " with every Swell plugin") : ""}
        {t(", dès ", ", from ")}
        {formatMoney(best.monthly, prefs, { short: true })}
        {t(" par mois", " a month")}
        {settings.trialDays > 0 && formulaIncludes(findFormula(settings, settings.trialFormulaId) ?? best.formula, productId)
          ? t(` · ${settings.trialDays} jours d'essai gratuit`, ` · ${settings.trialDays}-day free trial`)
          : ""}
        .
      </span>
    </Link>
  );
}

async function ResolvedDetail({ slug, site }: { slug: Promise<string>; site: Site }) {
  return <ProductDetail slug={await slug} site={site} />;
}

async function ProductDetail({ slug, site }: { slug: string; site: Site }) {
  const [found, lang] = await Promise.all([getProductBySlug(slug), getLang()]);
  if (!found) notFound();
  const t = makeT(lang);
  // Descriptions dans la langue du visiteur (l'anglais quand il est rempli).
  const { demo: savedDemo, ...product } = localizedProduct(found, lang);
  const beat = isInstrumental(product.type);
  // Instrumentales sur mix.swell-audio.fr, le reste sur swell-audio.fr.
  if (beat && site === "shop") redirect(`${MIX_URL}/instrumentales/${product.slug}`);
  if (!beat && site === "mix") redirect(`${SHOP_URL}/boutique/${product.slug}`);
  const demo = product.type === "vst" ? visibleDemo(product.slug, savedDemo) : null;
  const listHref = beat ? "/instrumentales" : "/boutique";

  return (
    <>
      <JsonLd data={productJsonLd(found)} />
      <Link href={listHref} className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-foreground">
        <ArrowLeft size={16} /> {beat ? t("Instrumentales", "Instrumentals") : t("Boutique", "Shop")}
      </Link>
      <article className="mt-6 grid grid-cols-1 gap-8 lg:grid-cols-2 lg:gap-12">
        <ProductGallery product={product} />

        <div>
          <p className="text-sm text-muted">{productTypeLabel(product.type, lang)}</p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight sm:text-4xl">{product.name}</h1>
          {!beat && (
            <Suspense fallback={null}>
              <RatingSummaryLink productId={product.id} />
            </Suspense>
          )}
          {product.shortDescription && <p className="mt-3 text-lg text-muted">{product.shortDescription}</p>}

          {(product.platforms.length > 0 || product.formats.length > 0) && (
            <div className="mt-5 flex items-start gap-3 rounded-xl border border-white/10 bg-surface px-4 py-3 text-sm">
              <Monitor size={18} className="mt-0.5 shrink-0 text-muted" />
              <div>
                {product.platforms.length > 0 && (
                  <p>
                    <span className="text-muted">{t("Compatible :", "Works on:")}</span> {product.platforms.map(platformLabel).join(" · ")}
                    {product.platforms.length === 1 && t(" uniquement", " only")}
                  </p>
                )}
                {product.formats.length > 0 && (
                  <p className="mt-0.5">
                    <span className="text-muted">{t("Formats :", "Formats:")}</span> {product.formats.map(formatLabel).join(", ")}
                  </p>
                )}
              </div>
            </div>
          )}

          {beat && (product.bpm || product.musicalKey) && (
            <div className="mt-5 flex items-center gap-3 rounded-xl border border-white/10 bg-surface px-4 py-3 text-sm">
              <Gauge size={18} className="shrink-0 text-muted" />
              <p>
                {product.bpm && (
                  <>
                    <span className="text-muted">{t("Tempo :", "Tempo:")}</span> {product.bpm} BPM
                  </>
                )}
                {product.bpm && product.musicalKey && <span className="text-muted"> · </span>}
                {product.musicalKey && (
                  <>
                    <span className="text-muted">{t("Tonalité :", "Key:")}</span> {product.musicalKey}
                  </>
                )}
              </p>
            </div>
          )}

          {product.genres.length > 0 && (
            <ul className="mt-5 flex flex-wrap gap-2">
              {product.genres.map((g) => (
                <li key={g}>
                  <Link
                    href={`${listHref}?genre=${encodeURIComponent(g)}`}
                    className="rounded-full border border-white/10 px-3 py-1 text-xs text-muted transition-colors hover:border-white/30 hover:text-foreground"
                  >
                    {g}
                  </Link>
                </li>
              ))}
            </ul>
          )}

          {demo && <ProductDemoBlock demo={demo} name={product.name} lang={lang} />}

          {/* La démo sans / avec remplace le simple extrait. */}
          {product.previewFile && !demo && (
            <div className="mt-6 flex items-center gap-4 rounded-2xl border border-white/5 bg-surface p-4">
              <PreviewButton src={mediaUrl(product.previewFile)} label={product.name} size="lg" />
              <div>
                <p className="font-medium">{t("Écouter l'extrait", "Listen to the preview")}</p>
                <p className="text-sm text-muted">{beat ? t("Extrait de la prod", "Snippet of the beat") : t("Aperçu du rendu du pack", "A taste of how it sounds")}</p>
              </div>
            </div>
          )}

          <div className="mt-6 rounded-2xl border border-white/10 bg-surface p-5">
            <p>
              <PriceTag priceCents={product.priceCents} compareAtCents={product.compareAtCents} size="lg" />
            </p>
            {product.compareAtCents && (
              <p className="mt-1 text-sm font-medium text-foreground/90">
                {product.saleLabel ?? t("Prix promo", "Sale price")}
                {product.saleEndsAt ? t(` jusqu'au ${saleEndFormat(lang).format(product.saleEndsAt)}`, ` until ${saleEndFormat(lang).format(product.saleEndsAt)}`) : ""}
              </p>
            )}
            {product.installerMacFile || product.installerWinFile ? (
              <p className="mt-1 text-sm text-muted">
                {lang === "en"
                  ? `${[product.installerMacFile && "Mac", product.installerWinFile && "Windows"].filter(Boolean).join(" and ")} installer: one click and it's installed.`
                  : `Installateur ${[product.installerMacFile && "Mac", product.installerWinFile && "Windows"].filter(Boolean).join(" et ")} : un clic et c'est installé.`}{" "}
                <Link href="/boutique/aide" className="underline hover:text-foreground">
                  {t("Aide", "Help")}
                </Link>
              </p>
            ) : (
              product.downloadName && (
                <p className="mt-1 text-sm text-muted">
                  {t("Téléchargement :", "Download:")} {fileFormat(product.downloadName)}
                  {product.downloadSize ? ` · ${fileSize(product.downloadSize, lang)}` : ""}
                </p>
              )
            )}
            {product.priceCents === 0 ? (
              <>
                {product.downloadFile ? (
                  <FreeDownloadButton
                    productId={product.id}
                    path={productPath(product)}
                    installers={{ mac: product.installerMacSize, win: product.installerWinSize }}
                  />
                ) : (
                  <p className="mt-4 rounded-lg border border-white/10 px-4 py-3 text-center text-sm text-muted">{t("Bientôt disponible", "Coming soon")}</p>
                )}
                <p className="mt-3 text-xs text-muted">
                  {t("Avec un compte gratuit. Ton fichier reste ensuite disponible dans ton espace.", "With a free account. Your file then stays available in your account.")}
                </p>
              </>
            ) : (
              <>
                <AddToCartButton productId={product.id} />
                {product.type === "vst" && !!product.trialDays && product.downloadFile && (
                  <TrialButton productId={product.id} path={productPath(product)} days={product.trialDays} />
                )}
                <p className="mt-3 text-xs text-muted">
                  {t("Téléchargement depuis ton espace après réception du paiement.", "Download from your account once payment is received.")}
                  {product.type === "vst" && !!product.trialDays && t(" Essai : avec un compte gratuit, une fois par plugin.", " Trial: with a free account, once per plugin.")}
                </p>
                {product.type === "vst" && <AllAccessNote productId={product.id} />}
              </>
            )}
          </div>
        </div>
      </article>
      {product.manualFile && (
        <a
          href={`/api/products/${product.id}/manual`}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-10 inline-flex items-center gap-2 rounded-lg border border-white/10 px-4 py-2.5 text-sm font-medium transition-colors hover:bg-white/5"
        >
          <BookOpen size={16} /> {t("Mode d'emploi (PDF)", "User manual (PDF)")}
        </a>
      )}
      {product.description && (
        <section className="mt-16 border-t border-white/10 pt-10">
          <h2 className="text-2xl font-bold tracking-tight">{t("Description", "Description")}</h2>
          <CollapsibleDescription text={product.description} />
        </section>
      )}
      {!beat && (
        <Suspense fallback={<div className="mt-16 h-40 animate-pulse rounded-2xl bg-white/5" />}>
          <ProductReviews productId={product.id} productName={product.name} slug={product.slug} path={productPath(product)} />
        </Suspense>
      )}
    </>
  );
}
