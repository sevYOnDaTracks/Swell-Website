"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { ArrowLeft, Loader2, Lock, ShoppingCart, X } from "lucide-react";
import { getCartProducts } from "@/app/actions/cart";
import { createOrder } from "@/app/actions/orders";
import { checkPromo } from "@/app/actions/promos";
import { askEmailVerification } from "@/components/auth/EmailVerificationPrompt";
import { closeCart, useCart } from "@/lib/cart";
import { mediaUrl, productPath, productTypeLabel } from "@/lib/shop-format";
import { isMobileMethod, methodLabel, methodOrderFor, type PayMethod, type PaymentOptions } from "@/lib/payments";
import { formatMinor, payCurrency, totalsIn } from "@/lib/money";
import { useMoney, useT } from "@/components/i18n/Prefs";
import { PaymentMethodPicker } from "./PaymentMethodPicker";

type CartProduct = Awaited<ReturnType<typeof getCartProducts>>[number];

// Ordre d'affichage des moyens de paiement.

export function CartView({
  payments,
  browseHref = "/boutique",
  variant = "page",
}: {
  payments: PaymentOptions;
  browseHref?: string;
  // "drawer" : une seule colonne, dans le panneau latéral.
  variant?: "page" | "drawer";
}) {
  const drawer = variant === "drawer";
  const router = useRouter();
  const cart = useCart();
  const t = useT();
  const money = useMoney();
  const available = methodOrderFor(money.currency).filter((m) => payments[m]);
  const [method, setMethod] = useState<PayMethod | null>(available[0] ?? null);
  const [waived, setWaived] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ordering, startOrder] = useTransition();
  const [promoInput, setPromoInput] = useState("");
  // kind / value : la remise est recalculée dans chaque devise (pourcentage du sous-total converti, ou montant converti).
  const [promo, setPromo] = useState<{ code: string; kind: string; value: number; discountCents: number } | null>(null);
  const [promoError, setPromoError] = useState<string | null>(null);
  const [checkingPromo, startPromo] = useTransition();
  const [products, setProducts] = useState<CartProduct[] | null>(null);
  const key = cart.ids.join(",");

  useEffect(() => {
    let active = true;
    getCartProducts(key ? key.split(",") : []).then((rows) => {
      if (!active) return;
      setProducts(rows);
      // Le panier a changé : la remise affichée n'est plus forcément la bonne.
      setPromo(null);
    });
    return () => {
      active = false;
    };
  }, [key]);

  if (products === null) {
    return <div className={`${drawer ? "" : "mt-10 "}h-40 animate-pulse rounded-2xl border border-white/5 bg-surface`} />;
  }

  // Dans l'ordre d'ajout ; un produit retiré de la boutique disparaît du panier.
  const items = cart.ids.flatMap((id) => products.filter((p) => p.id === id));
  // En euros (centimes) : sert aux règles (tout gratuit, couvert par le code promo), comme sur le serveur.
  const total = items.reduce((sum, p) => sum + p.priceCents, 0);
  const hasFreeItems = items.some((p) => p.priceCents === 0);
  const finalTotal = total - (promo?.discountCents ?? 0);
  // Montants affichés, dans la devise du visiteur : somme des prix vus, moins la remise convertie.
  const lineCents = items.map((p) => p.priceCents);
  const shown = totalsIn(lineCents, promo, money.currency, money.rates);
  // Commande couverte par le code (le serveur la valide sans paiement) : 0 affiché.
  const shownTotal = finalTotal === 0 ? 0 : shown.total;
  const shownDiscount = finalTotal === 0 ? shown.subtotal : shown.discount;
  // Devise réellement payée avec le moyen choisi (FCFA en mobile money, euros en Wero / virement...).
  const payCur = method ? payCurrency(method, money.currency) : money.currency;
  const payTotal = payCur !== money.currency ? totalsIn(lineCents, promo, payCur, money.rates).total : null;

  function applyPromo() {
    setPromoError(null);
    startPromo(async () => {
      const result = await checkPromo(promoInput, items.map((p) => p.id));
      if (!("code" in result) || !result.code) {
        setPromo(null);
        return setPromoError(result.error ?? t("Ce code promo n'est pas valable.", "This promo code isn't valid."));
      }
      setPromo({ code: result.code, kind: result.kind, value: result.value, discountCents: result.discountCents });
    });
  }

  function order(method: PayMethod) {
    setError(null);
    startOrder(async () => {
      const result = await createOrder(items.map((p) => p.id), waived, method, promo?.code);
      if ("needsAccount" in result) {
        closeCart();
        router.push("/inscription?next=%2Fpanier");
        return;
      }
      if ("needsVerification" in result) {
        setError(t("Confirme d'abord ton adresse email pour commander.", "Confirm your email address first to place an order."));
        askEmailVerification();
        return;
      }
      if ("error" in result) {
        setError(result.error);
        return;
      }
      result.doneIds.forEach(cart.remove);
      closeCart();
      router.push("/compte/plugins");
    });
  }

  if (items.length === 0) {
    return (
      <div className={`${drawer ? "" : "mt-10 "}rounded-2xl border border-dashed border-white/10 px-6 py-16 text-center`}>
        <ShoppingCart size={28} className="mx-auto text-muted" />
        <p className="mt-4 text-muted">{t("Ton panier est vide.", "Your cart is empty.")}</p>
        <Link
          href={browseHref}
          onClick={closeCart}
          className="mt-6 inline-flex items-center gap-2 rounded-lg bg-primary px-5 py-2.5 text-sm font-medium text-black hover:bg-neutral-200"
        >
          {browseHref === "/instrumentales" ? t("Voir les instrumentales", "See the instrumentals") : t("Voir la boutique", "Browse the shop")}
        </Link>
      </div>
    );
  }

  return (
    <div className={drawer ? "grid gap-4" : "mt-10 grid gap-6 lg:grid-cols-[minmax(0,1fr)_300px]"}>
      <ul className="divide-y divide-white/5 rounded-2xl border border-white/5 bg-surface">
        {items.map((p) => (
          <li key={p.id} className="flex items-center gap-4 p-4">
            <Link href={productPath(p)} onClick={closeCart} className={`relative ${drawer ? "h-16 w-16" : "h-20 w-20"} shrink-0 overflow-hidden rounded-lg bg-surface-2`}>
              {p.coverFile && <Image src={mediaUrl(p.coverFile)} alt="" fill sizes="80px" unoptimized className="object-cover" />}
            </Link>
            <div className="min-w-0 flex-1">
              <Link href={productPath(p)} onClick={closeCart} className="font-semibold hover:underline">
                {p.name}
              </Link>
              <p className="text-xs text-muted">{productTypeLabel(p.type, money.lang)}</p>
              {p.shortDescription && !drawer && <p className="mt-1 line-clamp-1 text-sm text-muted">{p.shortDescription}</p>}
            </div>
            <p className="shrink-0 text-right">
              <span className="block font-semibold">{money.format(p.priceCents)}</span>
              {p.compareAtCents && <s className="block text-xs text-muted">{money.format(p.compareAtCents)}</s>}
            </p>
            <button
              type="button"
              onClick={() => cart.remove(p.id)}
              aria-label={t(`Retirer ${p.name} du panier`, `Remove ${p.name} from your cart`)}
              className="shrink-0 rounded-md p-1.5 text-muted transition-colors hover:bg-white/10 hover:text-foreground"
            >
              <X size={16} />
            </button>
          </li>
        ))}
      </ul>

      <aside className="h-fit rounded-2xl border border-white/5 bg-surface p-5">
        <div className="flex items-center justify-between text-sm text-muted">
          <span>
            {t(`${items.length} article${items.length > 1 ? "s" : ""}`, `${items.length} item${items.length > 1 ? "s" : ""}`)}
          </span>
          <button type="button" onClick={cart.clear} className="hover:text-foreground">
            {t("Vider", "Clear")}
          </button>
        </div>
        <p className="mt-4 flex items-baseline justify-between">
          <span className="text-sm text-muted">Total</span>
          <span className="text-2xl font-bold tracking-tight">{money.formatMinor(shownTotal)}</span>
        </p>
        {promo && (
          <p className="mt-1 flex items-center justify-between text-sm text-muted">
            <span>
              {t("Code", "Code")} {promo.code}
              {t(" : ", ": ")}-{money.formatMinor(shownDiscount)}
            </span>
            <button type="button" onClick={() => setPromo(null)} className="underline underline-offset-2 hover:text-foreground">
              {t("Retirer", "Remove")}
            </button>
          </p>
        )}
        {total > 0 && !promo && (
          <div className="mt-4">
            <div className="flex gap-2">
              <label className="min-w-0 flex-1">
                <span className="sr-only">{t("Code promo", "Promo code")}</span>
                <input
                  value={promoInput}
                  onChange={(e) => setPromoInput(e.target.value)}
                  placeholder={t("Code promo", "Promo code")}
                  className="block w-full rounded-lg border border-white/10 bg-background/60 px-3 py-2 text-sm uppercase outline-none placeholder:normal-case focus:border-white/50"
                />
              </label>
              <button
                type="button"
                onClick={applyPromo}
                disabled={!promoInput.trim() || checkingPromo}
                className="rounded-lg border border-white/10 px-3 py-2 text-sm transition-colors hover:bg-white/5 disabled:opacity-50"
              >
                {t("Appliquer", "Apply")}
              </button>
            </div>
            {promoError && (
              <p role="alert" className="mt-2 text-xs text-red-300">
                {promoError}
              </p>
            )}
          </div>
        )}
        {hasFreeItems && total > 0 && (
          <p className="mt-3 text-xs text-muted">
            {t(
              "Les produits gratuits sont ajoutés à « Mes achats » dès la validation, sans attendre le paiement.",
              "Free products go to “My purchases” as soon as you confirm, without waiting for the payment.",
            )}
          </p>
        )}
        {total === 0 ? (
          <>
            {error && (
              <p role="alert" className="mt-3 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm text-red-300">
                {error}
              </p>
            )}
            <button
              type="button"
              onClick={() => order("paypal")}
              disabled={ordering}
              className="mt-5 flex w-full items-center justify-center gap-2 rounded-lg bg-primary px-4 py-3 text-sm font-medium text-black transition-colors hover:bg-neutral-200 disabled:opacity-50"
            >
              {ordering && <Loader2 size={16} className="animate-spin" />} {t("Ajouter à mes achats", "Add to my purchases")}
            </button>
            <p className="mt-3 text-xs text-muted">
              {t("Gratuit : tes fichiers sont disponibles tout de suite dans ton espace.", "Free: your files are available right away in your account.")}
            </p>
          </>
        ) : (finalTotal === 0 || available.length > 0) ? (
          <>
            {finalTotal > 0 && (
              <PaymentMethodPicker methods={available} value={method} onChange={setMethod} totalCents={finalTotal} lineCents={lineCents} promo={promo} />
            )}
            {finalTotal > 0 && method && payTotal !== null && (
              <p className="mt-2 text-xs text-muted">
                {t(
                  `Tu paieras ${formatMinor(payTotal, payCur, money.lang)} avec ${methodLabel(method, money.lang)}.`,
                  `You'll pay ${formatMinor(payTotal, payCur, money.lang)} with ${methodLabel(method, money.lang)}.`,
                )}
              </p>
            )}
            <label className="mt-5 flex items-start gap-2.5 text-xs leading-relaxed text-foreground/85">
              <input type="checkbox" checked={waived} onChange={(e) => setWaived(e.target.checked)} className="mt-0.5 h-4 w-4 shrink-0 accent-white" />
              {money.lang === "en" ? (
                <span>
                  I accept the{" "}
                  <Link href="/cgv" className="underline underline-offset-2">
                    terms of sale
                  </Link>
                  , I ask for download access as soon as the payment is received, and I give up my right of withdrawal once the download has started.
                </span>
              ) : (
                <span>
                  J&apos;accepte les{" "}
                  <Link href="/cgv" className="underline underline-offset-2">
                    CGV
                  </Link>
                  , je demande l&apos;accès au téléchargement dès réception du paiement et je renonce à mon droit de rétractation une fois le téléchargement commencé.
                </span>
              )}
            </label>
            {error && (
              <p role="alert" className="mt-3 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm text-red-300">
                {error}
              </p>
            )}
            <button
              type="button"
              onClick={() => order(finalTotal === 0 ? "paypal" : method!)}
              disabled={!waived || ordering || (finalTotal > 0 && !method)}
              className="mt-4 flex w-full items-center justify-center gap-2 rounded-lg bg-primary px-4 py-3 text-sm font-medium text-black transition-colors hover:bg-neutral-200 disabled:opacity-50"
            >
              {ordering && <Loader2 size={16} className="animate-spin" />}
              {finalTotal === 0
                ? t("Valider ma commande", "Confirm my order")
                : `${t("Commander", "Place order")} · ${method ? methodLabel(method, money.lang) : ""}`}
            </button>
            <p className="mt-3 text-xs text-muted">
              {method && isMobileMethod(method) && finalTotal > 0
                ? t(
                    "Tu verras mon numéro et le montant exact. Après le paiement, envoie la capture depuis ton espace : je valide ta commande dès réception.",
                    "You'll see my number and the exact amount. After paying, send the screenshot from your account: I confirm your order as soon as I get it.",
                  )
                : t(
                    "Ta commande reçoit une référence. Tes fichiers arrivent dans ton espace dès que le paiement est vérifié.",
                    "Your order gets a reference. Your files land in your account as soon as the payment is checked.",
                  )}
            </p>
          </>
        ) : (
          <>
            <button
              type="button"
              disabled
              className="mt-5 flex w-full items-center justify-center gap-2 rounded-lg bg-primary px-4 py-3 text-sm font-medium text-black opacity-50"
            >
              <Lock size={16} /> {t("Paiement bientôt disponible", "Payment coming soon")}
            </button>
            <p className="mt-3 text-xs text-muted">
              {t("Ton panier est gardé sur cet appareil en attendant l'ouverture des paiements.", "Your cart is saved on this device until payments open.")}
            </p>
          </>
        )}
        {drawer ? (
          <button type="button" onClick={closeCart} className="mt-5 inline-flex items-center gap-1.5 text-sm text-muted hover:text-foreground">
            <ArrowLeft size={14} /> {t("Continuer mes achats", "Keep shopping")}
          </button>
        ) : (
          <Link href={browseHref} className="mt-5 inline-flex items-center gap-1.5 text-sm text-muted hover:text-foreground">
            <ArrowLeft size={14} /> {t("Continuer mes achats", "Keep shopping")}
          </Link>
        )}
      </aside>
    </div>
  );
}
