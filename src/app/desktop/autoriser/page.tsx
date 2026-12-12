import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { MonitorDown } from "lucide-react";
import { authorizeDesktop } from "@/app/actions/desktop";
import { AuthShell } from "@/components/auth/AuthShell";
import { desktopCallback } from "@/lib/desktop-callback";
import { getT } from "@/lib/i18n-server";
import { getCurrentUser } from "@/lib/session";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t("Connecter Swell Audio Desktop — Swell", "Connect Swell Audio Desktop — Swell"), robots: { index: false, follow: false } };
}

// Ouverte par l'app : ?port=…&state=…&device=…  Le client confirme, puis le navigateur renvoie vers l'app.
export default async function AuthorizeDesktopPage({ searchParams }: PageProps<"/desktop/autoriser">) {
  const params = await searchParams;
  const one = (v: string | string[] | undefined) => (typeof v === "string" ? v : "");
  const port = one(params.port);
  const state = one(params.state);
  const device = one(params.device).slice(0, 80);
  const t = await getT();

  if (!desktopCallback(port, state)) {
    return (
      <AuthShell
        title={t("Lien invalide", "Invalid link")}
        subtitle={t("Relance la connexion depuis l'app Swell Audio Desktop.", "Start signing in again from the Swell Audio Desktop app.")}
        footer={null}
      >
        <Link href="/compte" className="text-sm underline underline-offset-4">
          {t("Aller à mon compte", "Go to my account")}
        </Link>
      </AuthShell>
    );
  }

  const user = await getCurrentUser();
  if (!user) {
    const back = `/desktop/autoriser?${new URLSearchParams({ port, state, device }).toString()}`;
    redirect(`/connexion?next=${encodeURIComponent(back)}`);
  }

  return (
    <AuthShell
      title={t("Connecter Swell Audio Desktop", "Connect Swell Audio Desktop")}
      subtitle={t(
        "L'app pourra voir tes plugins, les installer et les mettre à jour sur cet ordinateur.",
        "The app will be able to see your plugins, install them and keep them up to date on this computer.",
      )}
      footer={t("Tu pourras te déconnecter à tout moment depuis l'app.", "You can sign out at any time from the app.")}
    >
      <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/[0.03] p-4 text-sm">
        <MonitorDown size={22} className="shrink-0 text-white/70" />
        <div className="min-w-0">
          <p className="truncate font-medium">{device || t("Cet ordinateur", "This computer")}</p>
          <p className="truncate text-muted">{user.email}</p>
        </div>
      </div>
      <form action={authorizeDesktop} className="mt-5">
        <input type="hidden" name="port" value={port} />
        <input type="hidden" name="state" value={state} />
        <input type="hidden" name="device" value={device} />
        <button
          type="submit"
          className="w-full rounded-lg bg-primary px-4 py-2.5 text-sm font-medium text-black transition-colors hover:bg-neutral-200"
        >
          {t("Autoriser et revenir à l'app", "Allow and go back to the app")}
        </button>
      </form>
    </AuthShell>
  );
}
