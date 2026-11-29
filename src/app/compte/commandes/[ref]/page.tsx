import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ArrowLeft } from "lucide-react";
import { Card, DashboardShell, DashboardSkeleton } from "@/components/dashboard/DashboardShell";
import { CancelOrderButton } from "@/components/orders/CancelOrderButton";
import { OrderStatusBadge } from "@/components/orders/OrderStatus";
import { PaymentInstructions } from "@/components/orders/PaymentInstructions";
import { getMobileMoney, getMyOrder, getPaypalEmail, getTransferDetails, getWero } from "@/lib/orders";
import { methodLabel } from "@/lib/payments";
import { requireUser } from "@/lib/session";
import { getPrefs, getT } from "@/lib/i18n-server";
import { formatMinor, formatOrderAmount, orderAmount, priceIn } from "@/lib/money";

export async function generateMetadata() {
  const t = await getT();
  return { title: t("Ma commande — Swell", "My order — Swell") };
}


export default function OrderPage({ params }: PageProps<"/compte/commandes/[ref]">) {
  return (
    <Suspense fallback={<DashboardSkeleton />}>
      <OrderContent params={params} />
    </Suspense>
  );
}

async function OrderContent({ params }: Pick<PageProps<"/compte/commandes/[ref]">, "params">) {
  const user = await requireUser();
  const { ref } = await params;
  const order = await getMyOrder(user.id, decodeURIComponent(ref));
  if (!order) notFound();

  const { lang, rates } = await getPrefs();
  const t = (fr: string, en: string) => (lang === "en" ? en : fr);
  const longDate = new Intl.DateTimeFormat(lang === "en" ? "en-GB" : "fr-FR", { dateStyle: "long", timeStyle: "short", timeZone: "Europe/Paris" });
  const gift = order.method === "gift";
  const free = order.method === "free" || gift;

  // Montants dans la devise payée (celle de la commande, jamais reconvertie pour le total).
  // Lignes : prix converti avec la même règle qu'au panier, et remise = sous-total converti - montant payé.
  // Si le taux a changé depuis (livre) et que ça ne retombe plus juste, les lignes restent en euros.
  const paid = orderAmount(order);
  const lineMinor = order.items.map((i) => priceIn(i.priceCents, paid.currency, rates));
  const subtotalMinor = lineMinor.reduce((sum, m) => sum + m, 0);
  const discountMinor = subtotalMinor - paid.minor;
  const consistent = paid.currency === "EUR" || (discountMinor >= 0 && (order.discountCents > 0 || discountMinor === 0));
  const lineCurrency = consistent ? paid.currency : "EUR";
  const fmt = (minor: number) => formatMinor(minor, lineCurrency, lang);
  const linePrice = (cents: number, index: number) => fmt(consistent ? lineMinor[index] : cents);
  const subtotalLabel = fmt(consistent ? subtotalMinor : order.items.reduce((sum, i) => sum + i.priceCents, 0));
  const discountLabel = fmt(consistent && paid.currency !== "EUR" ? discountMinor : order.discountCents);

  return (
    <DashboardShell user={user} title={t(`Commande ${order.reference}`, `Order ${order.reference}`)}
      subtitle={t(`Passée le ${longDate.format(order.createdAt)}`, `Placed on ${longDate.format(order.createdAt)}`)}
    >
      <Link href="/compte" className="mb-6 inline-flex items-center gap-1.5 text-sm text-muted transition-colors hover:text-foreground">
        <ArrowLeft size={15} /> {t("Retour à mon espace", "Back to my account")}
      </Link>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <Card title={t("Détail", "Details")} action={<OrderStatusBadge status={order.status} free={free} gift={gift} />}>
            <ul className="divide-y divide-white/5 text-sm">
              {order.items.map((i, index) => (
                <li key={i.id} className="flex items-center justify-between gap-3 py-3 first:pt-0">
                  <span className="min-w-0 font-medium">{i.name}</span>
                  <span className="shrink-0 tabular-nums">{gift ? t("Offert", "Gift") : i.priceCents === 0 ? t("Gratuit", "Free") : linePrice(i.priceCents, index)}</span>
                </li>
              ))}
            </ul>
            {gift && order.giftNote && <p className="mt-3 rounded-lg bg-white/[0.04] px-3 py-2 text-sm italic">« {order.giftNote} »</p>}
            <dl className="mt-3 space-y-1.5 border-t border-white/10 pt-3 text-sm">
              {order.discountCents > 0 && (
                <>
                  <div className="flex justify-between gap-3 text-muted">
                    <dt>{t("Sous-total", "Subtotal")}</dt>
                    <dd className="tabular-nums">{subtotalLabel}</dd>
                  </div>
                  <div className="flex justify-between gap-3 text-muted">
                    <dt>
                      {t("Code promo", "Promo code")} <span className="font-mono">{order.promoCode}</span>
                    </dt>
                    <dd className="tabular-nums">−{discountLabel}</dd>
                  </div>
                </>
              )}
              <div className="flex justify-between gap-3 font-semibold">
                <dt>Total</dt>
                <dd className="tabular-nums">{gift ? t("Offert", "Gift") : order.totalCents === 0 ? t("Gratuit", "Free") : formatOrderAmount(order, lang)}</dd>
              </div>
            </dl>
          </Card>

          {order.status === "pending" && (
            <Card title={t("Paiement à effectuer", "Payment to make")}>
              <div className="text-sm">
                <PaymentInstructions order={order} paypalEmail={getPaypalEmail()} transfer={getTransferDetails()} mobile={getMobileMoney()} wero={getWero()} />
                <p className="mt-3 text-xs text-muted">
                  {t(
                    "Le paiement est vérifié à la main : tes fichiers apparaîtront dans « Mes achats » dès qu'il sera confirmé, et tu recevras un email.",
                    "Payments are checked by hand: your files will show up in “My purchases” once it's confirmed, and you'll get an email.",
                  )}
                </p>
              </div>
              <div className="mt-5 border-t border-white/5 pt-5">
                <CancelOrderButton orderId={order.id} reference={order.reference} />
              </div>
            </Card>
          )}

          {order.status === "paid" && (
            <Card title={t("Téléchargements", "Downloads")}>
              <p className="text-sm text-muted">
                {t("Tes fichiers sont disponibles dans", "Your files are available in")}{" "}
                <Link href="/compte/plugins" className="text-foreground underline underline-offset-4">
                  {t("Mes achats", "My purchases")}
                </Link>
                .
              </p>
            </Card>
          )}

          {order.status === "cancelled" && (
            <Card title={t("Commande annulée", "Order cancelled")}>
              <p className="text-sm text-muted">
                {t(
                  "Aucun paiement n'est attendu pour cette commande. Si tu avais déjà payé, réponds à l'email d'annulation pour que nous réglions ça.",
                  "No payment is expected for this order. If you'd already paid, reply to the cancellation email and we'll sort it out.",
                )}{" "}
                <Link href="/boutique" className="text-foreground underline underline-offset-4">
                  {t("Retour à la boutique", "Back to the shop")}
                </Link>
              </p>
            </Card>
          )}
        </div>

        <div className="self-start">
          <Card title={t("Informations", "Info")}>
            <dl className="space-y-3 text-sm">
              <div>
                <dt className="text-xs text-muted">{t("Numéro de commande", "Order number")}</dt>
                <dd className="font-mono font-semibold">{order.reference}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted">Date</dt>
                <dd>{longDate.format(order.createdAt)}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted">{t("Moyen de paiement", "Payment method")}</dt>
                <dd>{methodLabel(order.method, lang)}</dd>
              </div>
              {order.paidAt && (
                <div>
                  <dt className="text-xs text-muted">{free ? t("Validée le", "Confirmed on") : t("Paiement reçu le", "Payment received on")}</dt>
                  <dd>{longDate.format(order.paidAt)}</dd>
                </div>
              )}
              {order.status === "cancelled" && (
                <div>
                  <dt className="text-xs text-muted">{t("Annulée le", "Cancelled on")}</dt>
                  <dd>{longDate.format(order.updatedAt)}</dd>
                </div>
              )}
            </dl>
          </Card>
        </div>
      </div>
    </DashboardShell>
  );
}
