"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { ArrowRight, CornerDownLeft, Loader2, Piano, Search, X } from "lucide-react";
import { getSearchCatalog, type SearchItem } from "@/app/actions/search";
import { useLang, useMoney, useT } from "@/components/i18n/Prefs";
import { mediaUrl, productPath, productTypeLabel } from "@/lib/shop-format";
import type { Lang } from "@/lib/i18n";
import type { ProductType } from "@/db/schema";
import type { Site } from "@/lib/sites";

// Catalogue chargé une fois par page (et par langue), à la première ouverture.
const cache: Partial<Record<`${Site}-${Lang}`, Promise<SearchItem[]>>> = {};

const typeLabel = (type: string, lang: Lang) => productTypeLabel(type as ProductType, lang) ?? type;

const normalize = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase();

// Le raccourci affiché suit l'ordinateur : ⌘K sur Mac, Ctrl K ailleurs (rendu serveur compris).
const noSubscribe = () => () => {};
const isMac = () => /Mac|iPhone|iPad/.test(navigator.userAgent);

/** Loupe de la barre du haut : ouvre la recherche (aussi avec ⌘K, Ctrl+K ou /). */
export function SearchButton({ site, compact = false }: { site: Site; compact?: boolean }) {
  const [open, setOpen] = useState(false);
  const t = useT();
  const mac = useSyncExternalStore(noSubscribe, isMac, () => false);

  useEffect(() => {
    // Raccourcis sur la version ordinateur seulement (la barre mobile a aussi sa loupe).
    if (compact) return;
    function onKey(e: KeyboardEvent) {
      const target = e.target as HTMLElement | null;
      const typing = target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable);
      if ((e.key === "k" && (e.metaKey || e.ctrlKey)) || (e.key === "/" && !typing)) {
        e.preventDefault();
        setOpen(true);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [compact]);

  return (
    <>
      {compact ? (
        <button type="button" onClick={() => setOpen(true)} aria-label={t("Rechercher", "Search")} className="rounded-md p-2 text-muted hover:text-foreground">
          <Search size={21} />
        </button>
      ) : (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label={t("Rechercher", "Search")}
          className="flex h-10 items-center gap-2 rounded-lg px-2.5 text-sm text-muted transition-colors hover:bg-white/10 hover:text-foreground lg:w-60 lg:border lg:border-white/10 lg:bg-white/[0.04] lg:px-3 lg:hover:border-white/25 lg:hover:bg-white/[0.04]"
        >
          <Search size={17} className="shrink-0" />
          <span className="hidden flex-1 text-left lg:inline">{site === "mix" ? t("Rechercher une prod", "Search beats") : t("Rechercher un plugin", "Search plugins")}</span>
          <kbd className="hidden rounded border border-white/15 px-1.5 py-0.5 font-sans text-[11px] lg:inline">{mac ? "⌘K" : "Ctrl K"}</kbd>
        </button>
      )}
      {open && <SearchPanel site={site} onClose={() => setOpen(false)} />}
    </>
  );
}

function SearchPanel({ site, onClose }: { site: Site; onClose: () => void }) {
  const router = useRouter();
  const t = useT();
  const lang = useLang();
  const money = useMoney();
  const input = useRef<HTMLInputElement>(null);
  const [items, setItems] = useState<SearchItem[] | null>(null);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  // Filtres rapides : type de produit, prix maximum, promo.
  const [type, setType] = useState("");
  const [max, setMax] = useState<number | null>(null);
  const [sale, setSale] = useState(false);
  const listHref = site === "mix" ? "/instrumentales" : "/boutique";
  const types = useMemo(() => [...new Set((items ?? []).map((p) => p.type))], [items]);
  const hasSales = useMemo(() => (items ?? []).some((p) => p.compareAtCents != null), [items]);
  const filtering = Boolean(type || max !== null || sale);

  useEffect(() => {
    input.current?.focus();
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    let alive = true;
    (cache[`${site}-${lang}`] ??= getSearchCatalog(site)).then((list) => alive && setItems(list));
    return () => {
      alive = false;
      document.body.style.overflow = previous;
    };
  }, [site, lang]);

  const results = useMemo(() => {
    if (!items) return [];
    const pool = items.filter(
      (p) => (!type || p.type === type) && (max === null || p.priceCents <= max * 100) && (!sale || p.compareAtCents != null),
    );
    const q = normalize(query.trim());
    if (!q) return pool.slice(0, filtering ? 8 : 6);
    const words = q.split(/\s+/);
    return pool
      .map((p) => {
        const name = normalize(p.name);
        const hay = normalize(`${p.name} ${p.shortDescription} ${p.genres.join(" ")} ${typeLabel(p.type, lang)}`);
        if (!words.every((w) => hay.includes(w))) return null;
        // Les noms qui commencent par la recherche d'abord, puis ceux qui la contiennent, puis la description.
        const score = name.replace(/^swell\s+/, "").startsWith(q) ? 0 : name.includes(q) ? 1 : 2;
        return { p, score };
      })
      .filter((r) => r !== null)
      .sort((a, b) => a.score - b.score)
      .slice(0, 8)
      .map((r) => r.p);
  }, [items, query, lang, type, max, sale, filtering]);

  const go = (href: string) => {
    onClose();
    router.push(href);
  };
  const seeAll = () => {
    const params = new URLSearchParams();
    if (query.trim()) params.set("q", query.trim());
    if (site !== "mix") {
      if (type) params.set("type", type);
      if (max !== null) params.set("max", String(max));
      if (sale) params.set("promo", "1");
    }
    const qs = params.toString();
    go(qs ? `${listHref}?${qs}` : listHref);
  };
  const chip = (on: boolean) =>
    `shrink-0 rounded-full border px-3 py-1 text-xs transition-colors ${on ? "border-white bg-white text-black" : "border-white/10 text-muted hover:border-white/30 hover:text-foreground"}`;
  const prices = [
    { v: 0, label: t("Gratuit", "Free") },
    { v: 10, label: t("Moins de 10 €", "Under €10") },
    { v: 20, label: t("Moins de 20 €", "Under €20") },
    { v: 50, label: t("Moins de 50 €", "Under €50") },
  ];

  function onKeyDown(e: React.KeyboardEvent) {
    if (e.key === "Escape") onClose();
    else if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((a) => Math.min(a + 1, results.length));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((a) => Math.max(a - 1, 0));
    } else if (e.key === "Enter") {
      e.preventDefault();
      const p = results[active];
      if (p) go(productPath(p));
      else seeAll();
    }
  }

  return (
    <div className="fixed inset-0 z-[60] flex items-start justify-center bg-black/70 px-4 pt-[10vh] backdrop-blur-sm" onMouseDown={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t("Recherche", "Search")}
        onMouseDown={(e) => e.stopPropagation()}
        onKeyDown={onKeyDown}
        className="w-full max-w-2xl overflow-hidden rounded-2xl border border-white/15 bg-surface shadow-[0_30px_80px_-20px_rgba(0,0,0,0.9)]"
      >
        <div className="flex items-center gap-3 border-b border-white/10 px-4">
          <Search size={20} className="shrink-0 text-muted" />
          <input
            ref={input}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActive(0);
            }}
            placeholder={site === "mix" ? t("Une prod, un style, une tonalité…", "A beat, a style, a key…") : t("Un plugin, un effet, un instrument…", "A plugin, an effect, an instrument…")}
            aria-label={t("Rechercher", "Search")}
            className="h-14 min-w-0 flex-1 bg-transparent text-lg outline-none placeholder:text-muted"
          />
          <button type="button" onClick={onClose} aria-label={t("Fermer la recherche", "Close search")} className="rounded-md p-1.5 text-muted hover:bg-white/10 hover:text-foreground">
            <X size={18} />
          </button>
        </div>

        {items && items.length > 0 && (
          <div className="flex gap-2 overflow-x-auto border-b border-white/10 px-4 py-2.5 [scrollbar-width:none]" role="group" aria-label={t("Filtres", "Filters")}>
            {site !== "mix" && types.length > 1 && (
              <>
                <button type="button" aria-pressed={!type} className={chip(!type)} onClick={() => (setType(""), setActive(0))}>
                  {t("Tout", "All")}
                </button>
                {types.map((ty) => (
                  <button key={ty} type="button" aria-pressed={type === ty} className={chip(type === ty)} onClick={() => (setType(type === ty ? "" : ty), setActive(0))}>
                    {typeLabel(ty, lang)}
                  </button>
                ))}
                <span className="mx-1 w-px shrink-0 bg-white/10" aria-hidden />
              </>
            )}
            {prices.map((o) => (
              <button key={o.v} type="button" aria-pressed={max === o.v} className={chip(max === o.v)} onClick={() => (setMax(max === o.v ? null : o.v), setActive(0))}>
                {o.label}
              </button>
            ))}
            {hasSales && (
              <button type="button" aria-pressed={sale} className={chip(sale)} onClick={() => (setSale(!sale), setActive(0))}>
                {t("En promo", "On sale")}
              </button>
            )}
          </div>
        )}

        <div className="max-h-[60vh] overflow-y-auto p-2">
          {items === null ? (
            <p className="flex items-center justify-center gap-2 py-10 text-sm text-muted">
              <Loader2 size={16} className="animate-spin" /> {t("Chargement", "Loading")}
            </p>
          ) : results.length === 0 ? (
            <p className="py-10 text-center text-sm text-muted">
              {query.trim()
                ? t(`Rien ne correspond à « ${query.trim()} ».`, `Nothing matches “${query.trim()}”.`)
                : t("Aucun produit avec ces filtres.", "No products with these filters.")}
            </p>
          ) : (
            <>
              {!query.trim() && !filtering && <p className="px-3 pt-2 pb-1 text-xs text-muted">{t("Nouveautés", "New releases")}</p>}
              <ul>
                {results.map((p, i) => (
                  <li key={p.id}>
                    <button
                      type="button"
                      onMouseEnter={() => setActive(i)}
                      onClick={() => go(productPath(p))}
                      className={`flex w-full items-center gap-4 rounded-xl px-3 py-2.5 text-left transition-colors ${active === i ? "bg-white/[0.08]" : ""}`}
                    >
                      <span className="relative h-12 w-12 shrink-0 overflow-hidden rounded-lg bg-surface-2">
                        {p.coverFile ? (
                          <Image src={mediaUrl(p.coverFile)} alt="" fill sizes="48px" unoptimized className="object-cover" />
                        ) : (
                          <Piano size={18} className="absolute inset-0 m-auto text-white/50" />
                        )}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-medium">{p.name}</span>
                        <span className="block truncate text-sm text-muted">
                          {typeLabel(p.type, lang)}
                          {p.shortDescription ? ` · ${p.shortDescription}` : ""}
                        </span>
                      </span>
                      <span className="shrink-0 text-right text-sm tabular-nums">
                        <span className="block font-semibold">{money.format(p.priceCents)}</span>
                        {p.compareAtCents && <s className="block text-xs text-muted">{money.format(p.compareAtCents)}</s>}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>

        <button
          type="button"
          onMouseEnter={() => setActive(results.length)}
          onClick={seeAll}
          className={`flex w-full items-center justify-between border-t border-white/10 px-5 py-3.5 text-sm transition-colors ${active === results.length ? "bg-white/[0.06]" : ""}`}
        >
          <span className="flex items-center gap-2">
            {query.trim() || filtering
              ? query.trim()
                ? t(`Voir tous les résultats pour « ${query.trim()} »`, `See all results for “${query.trim()}”`)
                : t("Voir tous les résultats", "See all results")
              : site === "mix"
                ? t("Toutes les instrumentales", "All beats")
                : t("Toute la boutique", "Whole shop")}
            <ArrowRight size={15} />
          </span>
          <span className="hidden items-center gap-1 text-xs text-muted sm:flex">
            <CornerDownLeft size={13} /> {t("pour ouvrir · Échap pour fermer", "to open · Esc to close")}
          </span>
        </button>
      </div>
    </div>
  );
}
