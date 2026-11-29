import Link from "next/link";
import { Suspense } from "react";
import { asc, desc, eq, inArray } from "drizzle-orm";
import { ArrowRight, Download, KeyRound, MessageCircle, Monitor, Wallet } from "lucide-react";
import { Footer } from "@/components/landing/Footer";
import { Navbar } from "@/components/landing/Navbar";
import { SupportForm } from "@/components/support/SupportForm";
import { db } from "@/db";
import { license, product, shopOrder, shopOrderItem, supportSubjects, type SupportSubject } from "@/db/schema";
import { makeT, type Translator } from "@/lib/i18n";
import { getLang, getT } from "@/lib/i18n-server";
import { formatOrderAmount } from "@/lib/money";
import { getCurrentUser } from "@/lib/session";
import { currentSite } from "@/lib/site-server";
import { getSupportSettings } from "@/lib/support";

export async function generateMetadata() {
  const t = await getT();
  return {
    title: t("Support — Swell", "Support — Swell"),
    description: t(
      "Une question, un souci d'activation ou de paiement ? Écris au support Swell : réponse en général dans la journée.",
      "A question, an activation or payment issue? Write to Swell support: we usually reply within the day.",
    ),
  };
}

// Réponses rapides : elles règlent une bonne partie des demandes sans attendre.
const quickLinks = (t: Translator) => [
  {
    Icon: KeyRound,
    title: t("Activer ma licence", "Activate my licence"),
    text: t("Où trouver ta clé et comment la coller dans le plugin.", "Where to find your key and how to paste it into the plugin."),
    href: "/boutique/aide#activer",
  },
  {
    Icon: Download,
    title: t("Installer un plugin", "Install a plugin"),
    text: t("Installateur Mac ou Windows, et le faire apparaître dans ton logiciel.", "Mac or Windows installer, and getting it to show up in your software."),
    href: "/boutique/aide#installer",
  },
  {
    Icon: Monitor,
    title: t("Changer d'ordinateur", "Switch computers"),
    text: t("Libérer une activation pour passer sur une autre machine.", "Free up an activation to move to another machine."),
    href: "/boutique/aide#ordinateurs",
  },
  {
    Icon: Wallet,
    title: t("Payer et suivre une commande", "Pay and track an order"),
    text: t("PayPal, Wero, Wave, Orange Money : tes commandes et leur état.", "PayPal, Wero, Wave, Orange Money: your orders and their status."),
    href: "/compte/plugins",
  },
];

export default function SupportPage({ searchParams }: PageProps<"/support">) {
  return (
    <Suspense>
      <SupportContent searchParams={searchParams} />
    </Suspense>
  );
}

async function SupportContent({ searchParams }: Pick<PageProps<"/support">, "searchParams">) {
  const [site, user, settings, params] = await Promise.all([currentSite(), getCurrentUser(), getSupportSettings(), searchParams]);
  const asked = typeof params.sujet === "string" ? params.sujet : "";
  const defaultSubject = supportSubjects.includes(asked as SupportSubject) ? (asked as SupportSubject) : undefined;
  const lang = await getLang();
  const t = makeT(lang);

  // Plugins proposés : ceux du client d'abord (ses licences), puis le reste du catalogue.
  const [catalog, owned, orders] = await Promise.all([
    db.select({ id: product.id, name: product.name }).from(product).where(eq(product.published, true)).orderBy(asc(product.name)),
    user ? db.select({ productId: license.productId }).from(license).where(eq(license.userId, user.id)) : Promise.resolve([]),
    user
      ? db
          .select({
            id: shopOrder.id,
            reference: shopOrder.reference,
            totalCents: shopOrder.totalCents,
            method: shopOrder.method,
            currency: shopOrder.currency,
            payAmount: shopOrder.payAmount,
            createdAt: shopOrder.createdAt,
          })
          .from(shopOrder)
          .where(eq(shopOrder.userId, user.id))
          .orderBy(desc(shopOrder.createdAt))
          .limit(20)
      : Promise.resolve([]),
  ]);
  const ownedIds = new Set(owned.map((o) => o.productId));
  const products = [...catalog.filter((p) => ownedIds.has(p.id)), ...catalog.filter((p) => !ownedIds.has(p.id))].map((p) => ({
    id: p.id,
    label: ownedIds.has(p.id) ? t(`${p.name} (dans ton espace)`, `${p.name} (in your account)`) : p.name,
  }));
  const items = orders.length
    ? await db.select({ orderId: shopOrderItem.orderId, name: shopOrderItem.name }).from(shopOrderItem).where(inArray(shopOrderItem.orderId, orders.map((o) => o.id)))
    : [];
  const orderOptions = orders.map((o) => ({
    id: o.id,
    label: `${o.reference} · ${items
      .filter((i) => i.orderId === o.id)
      .map((i) => i.name)
      .join(", ")} · ${o.totalCents ? formatOrderAmount(o, lang) : t("gratuit", "free")}`,
  }));
  const whatsapp = settings.whatsapp.replace(/[^\d]/g, "");

  return (
    <>
      <Navbar site={site} />
      <main className="flex-1">
        <section className="mx-auto max-w-5xl px-4 pt-16 pb-10 sm:px-6">
          <h1 className="font-condensed text-6xl leading-[0.95] tracking-tight uppercase sm:text-7xl">Support</h1>
          <p className="mt-4 max-w-xl text-lg leading-relaxed text-foreground/85">
            {t(
              "Une question, un souci d'activation ou de paiement ? Écris-nous : on répond en général dans la journée.",
              "A question, an activation or payment issue? Write to us: we usually reply within the day.",
            )}
          </p>
          {user && (
            <Link href="/compte/support" className="mt-4 inline-flex items-center gap-1.5 text-sm text-muted underline-offset-4 hover:text-foreground hover:underline">
              {t("Voir mes demandes", "See my requests")} <ArrowRight size={14} />
            </Link>
          )}
        </section>

        <section className="mx-auto max-w-5xl px-4 sm:px-6">
          <h2 className="text-sm font-medium text-muted">{t("Souvent, la réponse est déjà là", "The answer is often already here")}</h2>
          <ul className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
            {quickLinks(t).map(({ Icon, title, text, href }) => (
              <li key={href}>
                <Link href={href} className="group flex items-start gap-4 rounded-xl border border-white/10 px-4 py-3.5 transition-colors hover:border-white/30">
                  <Icon size={18} className="mt-0.5 shrink-0 text-muted" />
                  <span className="min-w-0 flex-1">
                    <span className="block font-medium">{title}</span>
                    <span className="block text-sm text-muted">{text}</span>
                  </span>
                  <ArrowRight size={16} className="mt-1 shrink-0 text-muted transition-transform group-hover:translate-x-0.5 group-hover:text-foreground" />
                </Link>
              </li>
            ))}
          </ul>
        </section>

        <section className="mx-auto grid grid-cols-1 max-w-5xl gap-8 px-4 py-12 sm:px-6 lg:grid-cols-[minmax(0,1fr)_260px]">
          <div>
            <h2 className="mb-4 text-xl font-semibold">{t("Écrire au support", "Write to support")}</h2>
            <SupportForm viewer={user ? { name: user.name, email: user.email } : null} products={products} orders={orderOptions} defaultSubject={defaultSubject} />
          </div>
          <aside className="space-y-4 text-sm lg:pt-12">
            {whatsapp && (
              <a
                href={`https://wa.me/${whatsapp}`}
                target="_blank"
                rel="noopener"
                className="flex items-center gap-3 rounded-xl border border-white/10 px-4 py-3.5 transition-colors hover:border-white/30"
              >
                <MessageCircle size={18} className="shrink-0" />
                <span>
                  <span className="block font-medium">WhatsApp</span>
                  <span className="block text-muted">{t("Pour une question rapide", "For a quick question")}</span>
                </span>
              </a>
            )}
            <div className="rounded-xl border border-white/5 px-4 py-3.5 text-muted">
              <p className="font-medium text-foreground">{t("Pour aller plus vite", "To speed things up")}</p>
              <ul className="mt-2 list-disc space-y-1 pl-4">
                <li>{t("Ton système (Mac ou Windows) et ton logiciel de musique", "Your system (Mac or Windows) and your music software")}</li>
                <li>{t("Le message d'erreur exact, ou une capture d'écran", "The exact error message, or a screenshot")}</li>
                <li>{t("La référence de ta commande (SW-…) pour un paiement", "Your order reference (SW-…) for a payment")}</li>
              </ul>
            </div>
          </aside>
        </section>
      </main>
      <Footer site={site} />
    </>
  );
}
