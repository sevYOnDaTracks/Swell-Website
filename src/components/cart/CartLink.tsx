"use client";

import { ShoppingCart } from "lucide-react";
import { openCart, useCart } from "@/lib/cart";
import { useT } from "@/components/i18n/Prefs";

/** Icône du panier dans le menu, avec le nombre d'articles : ouvre le panneau latéral. */
export function CartLink({ onClick }: { onClick?: () => void }) {
  const { count } = useCart();
  const t = useT();
  return (
    <button
      type="button"
      onClick={() => {
        onClick?.();
        openCart();
      }}
      aria-label={count ? t(`Panier (${count} article${count > 1 ? "s" : ""})`, `Cart (${count} item${count > 1 ? "s" : ""})`) : t("Panier", "Cart")}
      className="relative flex h-9 w-9 items-center justify-center rounded-lg text-muted transition-colors hover:bg-white/10 hover:text-foreground"
    >
      <ShoppingCart size={18} />
      {count > 0 && (
        <span className="absolute -top-0.5 -right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-white px-1 text-[10px] font-bold text-black">
          {count}
        </span>
      )}
    </button>
  );
}
