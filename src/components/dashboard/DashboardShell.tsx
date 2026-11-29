import type { ReactNode } from "react";
import Link from "next/link";
import { AudioLines, House, ShoppingBag } from "lucide-react";
import { CartDrawer } from "@/components/cart/CartDrawer";
import { CartLink } from "@/components/cart/CartLink";
import { Logo } from "@/components/landing/Logo";
import { makeT } from "@/lib/i18n";
import { getLang } from "@/lib/i18n-server";
import { currentSite } from "@/lib/site-server";
import type { Site } from "@/lib/sites";
import { Avatar } from "./Avatar";
import { and, count, countDistinct, eq, isNotNull, notInArray } from "drizzle-orm";
import { db } from "@/db";
import { booking, shopOrder, shopOrderItem, supportTicket } from "@/db/schema";
import { AdminFrame, type AdminCounts } from "./AdminSidebar";
import { DashboardNav } from "./DashboardNav";
import { SignOutButton } from "./SignOutButton";

type User = { name: string; email: string; image?: string | null; role: string };

// Liens vers le site public, écrits en toutes lettres pour que le client retrouve toujours la boutique.
// Libellés anglais : seulement sur la boutique (mix. reste en français).
const PUBLIC_LINKS: Record<Site, { href: string; label: string; labelEn?: string; Icon: typeof ShoppingBag }[]> = {
  shop: [
    { href: "/", label: "Accueil", labelEn: "Home", Icon: House },
    { href: "/boutique", label: "Boutique", labelEn: "Shop", Icon: ShoppingBag },
  ],
  mix: [
    { href: "/", label: "Accueil", Icon: House },
    { href: "/instrumentales", label: "Instrumentales", Icon: AudioLines },
  ],
};

/** Ce qui attend une action de l'admin : demandes de séance, commandes et pass à valider, demandes de support. */
async function adminCounts(): Promise<AdminCounts> {
  const [[b], [o], [p], [s]] = await Promise.all([
    db.select({ n: count() }).from(booking).where(eq(booking.status, "pending")),
    db.select({ n: count() }).from(shopOrder).where(and(eq(shopOrder.status, "pending"), notInArray(shopOrder.method, ["free", "gift"]))),
    db
      .select({ n: countDistinct(shopOrder.id) })
      .from(shopOrder)
      .innerJoin(shopOrderItem, eq(shopOrderItem.orderId, shopOrder.id))
      .where(and(eq(shopOrder.status, "pending"), isNotNull(shopOrderItem.subscriptionDays))),
    db.select({ n: count() }).from(supportTicket).where(eq(supportTicket.status, "open")),
  ]);
  return { bookings: b?.n ?? 0, orders: o?.n ?? 0, passes: p?.n ?? 0, support: s?.n ?? 0 };
}

export async function DashboardShell({
  user,
  title,
  subtitle,
  children,
}: {
  user: User;
  title: string;
  subtitle?: string;
  children: ReactNode;
}) {
  const isAdmin = user.role === "admin";
  // Le menu suit le site : plugins sur swell-audio.fr, réservations sur mix.swell-audio.fr.
  const site = await currentSite();
  const t = makeT(site === "mix" ? "fr" : await getLang());
  const links = PUBLIC_LINKS[site].map((l) => ({ ...l, label: l.labelEn ? t(l.label, l.labelEn) : l.label }));
  // Le lien principal vers le catalogue : la boutique de plugins, ou les instrumentales sur mix.
  const browseLink = links[1];
  const counts = isAdmin ? await adminCounts() : { bookings: 0, orders: 0, passes: 0, support: 0 };

  return (
    <div className="flex min-h-full flex-1 flex-col">
      <CartDrawer browseHref={browseLink.href} />
      <header className="border-b border-white/5 bg-surface/60 backdrop-blur">
        <div className={`mx-auto flex h-16 items-center justify-between gap-4 px-4 sm:px-6 ${isAdmin ? "max-w-none" : "max-w-6xl"}`}>
          <div className="flex items-center gap-4 lg:gap-6">
            <Logo />
            <nav aria-label="Site" className="hidden items-center gap-1 md:flex">
              {links.map(({ href, label, Icon }) => (
                <Link
                  key={href}
                  href={href}
                  className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-muted transition-colors hover:bg-white/10 hover:text-foreground"
                >
                  <Icon size={16} /> {label}
                </Link>
              ))}
            </nav>
            <span aria-hidden className="hidden h-5 w-px bg-white/15 md:block" />
            <nav aria-label="Espace" className="hidden md:block">
              <DashboardNav isAdmin={isAdmin} site={site} />
            </nav>
          </div>
          <div className="flex items-center gap-2 sm:gap-3">
            <CartLink />
            <Link href="/compte/profil" aria-label={t("Mon profil", "My profile")} className="flex items-center gap-3 rounded-lg px-1.5 py-1 transition-colors hover:bg-white/5">
              <div className="hidden text-right lg:block">
                <p className="text-sm font-medium leading-tight">{user.name}</p>
                <p className="text-xs text-muted">{user.email}</p>
              </div>
              <Avatar name={user.name} image={user.image} size={34} />
            </Link>
            <SignOutButton />
          </div>
        </div>
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 pb-3 md:hidden">
          <Link
            href={browseLink.href}
            className="flex shrink-0 items-center gap-2 rounded-lg border border-white/10 px-3 py-2 text-sm transition-colors hover:bg-white/10"
          >
            <browseLink.Icon size={16} /> {browseLink.label}
          </Link>
          <nav aria-label="Espace" className="min-w-0 overflow-x-auto">
            <DashboardNav isAdmin={isAdmin} site={site} />
          </nav>
        </div>
      </header>

      <AdminFrame isAdmin={isAdmin} counts={counts}>
        <main className="mx-auto w-full min-w-0 max-w-6xl flex-1 px-4 py-10 sm:px-6">
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{title}</h1>
          {subtitle && <p className="mt-1 text-muted">{subtitle}</p>}
          <div className="mt-8">{children}</div>
        </main>
      </AdminFrame>
    </div>
  );
}

export function Card({ title, children, action }: { title: string; children: ReactNode; action?: ReactNode }) {
  return (
    <section className="rounded-2xl border border-white/5 bg-surface p-6">
      <div className="flex items-center justify-between gap-4">
        <h2 className="font-semibold">{title}</h2>
        {action}
      </div>
      <div className="mt-4">{children}</div>
    </section>
  );
}

export function EmptyState({ children }: { children: ReactNode }) {
  return (
    <p className="rounded-xl border border-dashed border-white/10 px-4 py-8 text-center text-sm text-muted">
      {children}
    </p>
  );
}

export function DashboardSkeleton() {
  return (
    <div className="mx-auto w-full max-w-6xl flex-1 animate-pulse px-4 py-24 sm:px-6">
      <div className="h-8 w-64 rounded-lg bg-white/5" />
      <div className="mt-10 grid grid-cols-1 gap-4 md:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <div key={i} className="h-32 rounded-2xl bg-white/5" />
        ))}
      </div>
    </div>
  );
}
