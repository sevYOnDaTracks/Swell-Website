import { ShopHero } from "@/components/landing/ShopHero";
import { getLocalizedHomeSettings } from "@/lib/home";
import { getPublishedProducts } from "@/lib/shop";
import { getPrefs } from "@/lib/i18n-server";
import { makeT } from "@/lib/i18n";
import { formatMoney } from "@/lib/money";
import { localizedProduct, mediaUrl, productPath, saleBadge } from "@/lib/shop-format";
import { lowestMonthlyCents, visibleFormulas } from "@/lib/subscription-plans";
import { getPublicSubscriptionSettings } from "@/lib/subscriptions";
import { HeroSlider, type HeroSlide } from "./HeroSlider";

/**
 * Premier écran de l'accueil. Les annonces viennent d'Admin → Accueil ; sans annonce réglée,
 * il montre tout seul le dernier plugin sorti, l'abonnement et les promos en cours.
 */
export async function HomeHero() {
  const [home, allProducts, sub, prefs] = await Promise.all([getLocalizedHomeSettings(), getPublishedProducts(), getPublicSubscriptionSettings(), getPrefs()]);
  const { lang } = prefs;
  const t = makeT(lang);
  const money = (cents: number, short?: boolean) => formatMoney(cents, prefs, { short });
  const saleEnd = new Intl.DateTimeFormat(lang === "en" ? "en-GB" : "fr-FR", { day: "numeric", month: "long", timeZone: "Europe/Paris" });
  const products = allProducts.map((p) => localizedProduct(p, lang));
  const byId = new Map(products.map((p) => [p.id, p]));
  const bySlug = new Map(products.map((p) => [p.slug, p]));
  // Le produit d'une annonce : celui choisi dans l'admin, sinon celui de son lien (/boutique/<slug>).
  const productOf = (productId: string | null | undefined, href: string) =>
    (productId ? byId.get(productId) : undefined) ?? bySlug.get(href.match(/^\/boutique\/([^/?#]+)/)?.[1] ?? "");
  const previewOf = (p: (typeof products)[number] | undefined) => (p?.previewFile ? { src: mediaUrl(p.previewFile), label: p.name } : null);
  const plugins = products.filter((p) => p.type === "vst" && p.coverFile);

  let slides: HeroSlide[] = home.slides.map((s) => {
    const p = productOf(s.productId, s.href);
    const productImage = p?.coverFile ? mediaUrl(p.coverFile) : null;
    return {
      id: s.id,
      badge: s.badge,
      title: s.title,
      text: s.text,
      ctaLabel: s.ctaLabel,
      href: s.href,
      mode: s.imageFile ? (s.imageLayout === "framed" ? "framed" : "background") : productImage ? "product" : "mosaic",
      images: s.imageFile ? [mediaUrl(s.imageFile)] : productImage ? [productImage] : plugins.slice(0, 4).map((x) => mediaUrl(x.coverFile!)),
      preview: previewOf(p),
    };
  });

  if (slides.length === 0) {
    const latest = plugins[0];
    if (latest) {
      slides.push({
        id: `auto-new-${latest.id}`,
        badge: t("Nouveau", "New"),
        title: latest.name,
        text: latest.shortDescription,
        ctaLabel: t("Découvrir", "Discover"),
        href: productPath(latest),
        mode: "product",
        images: [mediaUrl(latest.coverFile!)],
        preview: previewOf(latest),
      });
    }
    const formulas = visibleFormulas(sub);
    const prices = formulas.flatMap((f) => lowestMonthlyCents(sub, f) ?? []);
    if (sub.enabled && prices.length > 0) {
      slides.push({
        id: "auto-subscription",
        badge: sub.trialDays > 0 ? t(`${sub.trialDays} jours gratuits`, `${sub.trialDays} days free`) : t("Abonnement", "Subscription"),
        title: t("Tous tes plugins. Un seul pass.", "All your plugins. One pass."),
        text: t(
          `Choisis ta formule dès ${money(Math.min(...prices), true)} par mois. Prépayé, sans engagement, sans prélèvement automatique.`,
          `Pick your plan from ${money(Math.min(...prices), true)} a month. Prepaid, no commitment, no automatic payments.`,
        ),
        ctaLabel: t("Voir les formules", "See the plans"),
        href: "/abonnement",
        mode: "mosaic",
        images: plugins.slice(0, 4).map((p) => mediaUrl(p.coverFile!)),
      });
    }
    for (const p of products.filter((x) => x.compareAtCents && x.coverFile).slice(0, 2)) {
      slides.push({
        id: `auto-sale-${p.id}`,
        badge: t(saleBadge(p.priceCents, p.compareAtCents!), saleBadge(p.priceCents, p.compareAtCents!).replace(" %", "%")),
        title: p.name,
        text: t(
          `${money(p.priceCents)} au lieu de ${money(p.compareAtCents!)}${p.saleEndsAt ? `, jusqu'au ${saleEnd.format(p.saleEndsAt)}` : ""}. ${p.shortDescription}`,
          `${money(p.priceCents)} instead of ${money(p.compareAtCents!)}${p.saleEndsAt ? `, until ${saleEnd.format(p.saleEndsAt)}` : ""}. ${p.shortDescription}`,
        ).trim(),
        ctaLabel: t("En profiter", "Grab it"),
        href: productPath(p),
        mode: "product",
        images: [mediaUrl(p.coverFile!)],
        preview: previewOf(p),
      });
    }
  }

  slides = slides.filter((s) => s.title);
  // Rien à annoncer : l'ancien premier écran de la boutique.
  if (slides.length === 0) return <ShopHero />;
  return <HeroSlider slides={slides} />;
}
