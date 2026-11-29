import type { Metadata } from "next";
import { getT } from "@/lib/i18n-server";

// Page de compte : un titre à elle, et hors des résultats de recherche.
export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t("Nouveau mot de passe — Swell", "New password — Swell"), robots: { index: false, follow: true } };
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
