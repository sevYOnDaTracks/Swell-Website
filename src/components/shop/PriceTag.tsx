"use client";

import { useMoney } from "@/components/i18n/Prefs";
import { saleBadge } from "@/lib/shop-format";

const SIZES = {
  sm: { price: "text-sm font-semibold sm:text-base", was: "text-xs sm:text-sm", badge: "text-[10px] px-1.5" },
  lg: { price: "text-3xl font-bold tracking-tight", was: "text-lg", badge: "text-xs px-2 py-0.5" },
} as const;

/** Prix d'un produit (dans la devise du visiteur), avec l'ancien prix barré et la remise quand un prix promo est en cours. */
export function PriceTag({
  priceCents,
  compareAtCents,
  size = "sm",
  className = "",
}: {
  priceCents: number;
  compareAtCents?: number | null;
  size?: keyof typeof SIZES;
  className?: string;
}) {
  const money = useMoney();
  const s = SIZES[size];
  if (!compareAtCents) return <span className={`${s.price} ${className}`}>{money.format(priceCents)}</span>;
  const was = money.format(compareAtCents);
  return (
    <span className={`inline-flex flex-wrap items-baseline gap-x-2 gap-y-0.5 ${className}`}>
      <span className={s.price}>{money.format(priceCents)}</span>
      <s className={`${s.was} text-muted`} aria-label={money.lang === "en" ? `instead of ${was}` : `au lieu de ${was}`}>
        {was}
      </s>
      <span className={`${s.badge} self-center rounded-full bg-white font-semibold text-black`}>{money.lang === "en" ? saleBadge(priceCents, compareAtCents).replace(" %", "%") : saleBadge(priceCents, compareAtCents)}</span>
    </span>
  );
}
