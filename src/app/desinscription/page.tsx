import { Suspense } from "react";
import { Footer } from "@/components/landing/Footer";
import { Navbar } from "@/components/landing/Navbar";
import { T } from "@/components/i18n/Prefs";
import { UnsubscribeButton } from "@/components/marketing/UnsubscribeButton";
import { getT } from "@/lib/i18n-server";

export async function generateMetadata() {
  const t = await getT();
  return { title: t("Se désinscrire — Swell", "Unsubscribe — Swell"), robots: { index: false, follow: false } };
}

export default function UnsubscribePage({ searchParams }: PageProps<"/desinscription">) {
  return (
    <>
      <Navbar />
      <main className="mx-auto w-full max-w-xl flex-1 px-4 py-20 sm:px-6">
        <h1 className="font-condensed text-5xl leading-none tracking-tight uppercase">
          <T fr="Ne plus recevoir nos emails" en="Stop getting our emails" />
        </h1>
        <p className="mt-4 text-foreground/85">
          <T fr="Tu ne recevras plus les nouveautés ni les promos de Swell. Un clic suffit." en="You won't get Swell news or deals any more. One click is all it takes." />
        </p>
        <div className="mt-8">
          <Suspense>
            <Confirm searchParams={searchParams} />
          </Suspense>
        </div>
      </main>
      <Footer />
    </>
  );
}

async function Confirm({ searchParams }: Pick<PageProps<"/desinscription">, "searchParams">) {
  const params = await searchParams;
  const u = typeof params.u === "string" ? params.u : "";
  const token = typeof params.t === "string" ? params.t : "";
  if (!u || !token) {
    const t = await getT();
    return (
      <p className="text-sm text-muted">
        {t(
          "Ce lien est incomplet. Utilise le lien en bas d'un de nos emails, ou change ton choix dans ton profil.",
          "This link is incomplete. Use the link at the bottom of one of our emails, or change your choice in your profile.",
        )}
      </p>
    );
  }
  return <UnsubscribeButton userId={u} token={token} />;
}
