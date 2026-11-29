import type { orderStatuses } from "@/db/schema";
import { T } from "@/components/i18n/Prefs";

type OrderStatus = (typeof orderStatuses)[number];

const LABELS: Record<OrderStatus, { fr: string; en: string }> = {
  pending: { fr: "En attente de paiement", en: "Awaiting payment" },
  paid: { fr: "Payée", en: "Paid" },
  cancelled: { fr: "Annulée", en: "Cancelled" },
};

const STYLES: Record<OrderStatus, string> = {
  pending: "border border-white/20 text-foreground",
  paid: "bg-white text-black",
  cancelled: "bg-white/5 text-muted line-through",
};

/** Statut d'une commande, lisible par le client. Une commande gratuite s'affiche « Validée », un cadeau « Offerte ». */
export function OrderStatusBadge({ status, free = false, gift = false }: { status: OrderStatus; free?: boolean; gift?: boolean }) {
  const label =
    status === "paid" && gift ? { fr: "Offerte", en: "Gift" } : status === "paid" && free ? { fr: "Validée", en: "Confirmed" } : LABELS[status];
  return (
    <span className={`rounded-full px-2.5 py-1 text-xs whitespace-nowrap ${STYLES[status]}`}>
      <T fr={label.fr} en={label.en} />
    </span>
  );
}
