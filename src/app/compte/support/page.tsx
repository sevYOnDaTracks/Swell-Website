import Link from "next/link";
import { Suspense } from "react";
import { ChevronRight, LifeBuoy } from "lucide-react";
import { Card, DashboardShell, DashboardSkeleton, EmptyState } from "@/components/dashboard/DashboardShell";
import { getLang, getT } from "@/lib/i18n-server";
import { makeT } from "@/lib/i18n";
import { requireUser } from "@/lib/session";
import { getMyTickets } from "@/lib/support";
import { subjectLabel, supportStatusLabel } from "@/lib/support-format";

export async function generateMetadata() {
  const t = await getT();
  return { title: t("Mes demandes — Swell", "My requests — Swell") };
}

export default function MyTicketsPage() {
  return (
    <Suspense fallback={<DashboardSkeleton />}>
      <MyTicketsContent />
    </Suspense>
  );
}

async function MyTicketsContent() {
  const user = await requireUser();
  const tickets = await getMyTickets(user.id);
  const lang = await getLang();
  const tr = makeT(lang);
  const when = new Intl.DateTimeFormat(lang === "en" ? "en-GB" : "fr-FR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Paris" });
  return (
    <DashboardShell user={user} title={tr("Mes demandes", "My requests")} subtitle={tr("Tes échanges avec le support Swell.", "Your conversations with Swell support.")}>
      <Card
        title={tr("Demandes", "Requests")}
        action={
          <Link href="/support" className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3 py-2 text-sm font-medium text-black hover:bg-neutral-200">
            <LifeBuoy size={15} /> {tr("Nouvelle demande", "New request")}
          </Link>
        }
      >
        {tickets.length === 0 ? (
          <EmptyState>
            {tr(
              "Aucune demande pour l'instant. Une question ? Le support te répond en général dans la journée.",
              "No requests yet. Got a question? Support usually replies within the day.",
            )}
          </EmptyState>
        ) : (
          <ul className="divide-y divide-white/5">
            {tickets.map((t) => (
              <li key={t.id}>
                <Link href={`/support/suivi/${t.reference}?t=${t.token}`} className="group flex items-center gap-4 py-3.5">
                  <div className="min-w-0 flex-1">
                    <p className="flex flex-wrap items-center gap-2 font-medium">
                      {subjectLabel(t.subject, lang)}
                      <span className={`rounded-full px-2 py-0.5 text-xs font-normal ${t.status === "answered" ? "bg-white text-black" : "bg-white/10 text-muted"}`}>
                        {supportStatusLabel(t.status, lang)}
                      </span>
                    </p>
                    <p className="text-sm text-muted">
                      {t.reference} · {tr("dernier message le", "last message on")} {when.format(t.lastMessageAt)}
                    </p>
                  </div>
                  <ChevronRight size={18} className="shrink-0 text-muted group-hover:text-foreground" />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </DashboardShell>
  );
}
