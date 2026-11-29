"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Download, Loader2 } from "lucide-react";
import { claimFreeProduct } from "@/app/actions/orders";
import { askEmailVerification } from "@/components/auth/EmailVerificationPrompt";
import { detectOs, type Installers } from "@/components/shop/DownloadChoice";
import { useT } from "@/components/i18n/Prefs";

/** Téléchargement d'un produit gratuit : sans compte, on passe d'abord par l'inscription. */
export function FreeDownloadButton({ productId, path, installers }: { productId: string; path: string; installers?: Installers }) {
  const router = useRouter();
  const t = useT();
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  function onClick() {
    setError(null);
    start(async () => {
      const result = await claimFreeProduct(productId);
      if ("needsAccount" in result) {
        router.push(`/inscription?next=${encodeURIComponent(path)}`);
        return;
      }
      if ("needsVerification" in result) {
        setError(t("Confirme d'abord ton adresse email pour télécharger.", "Confirm your email address first to download."));
        askEmailVerification();
        return;
      }
      if ("error" in result) {
        setError(result.error);
        return;
      }
      // Un lien de téléchargement ne quitte pas la page ; router.push ne sait pas ouvrir une route d'API.
      const link = document.createElement("a");
      // L'installateur du système du visiteur s'il existe ; les autres restent dans son espace.
      const os = detectOs();
      const hasInstaller = (os === "mac" && installers?.mac != null) || (os === "win" && installers?.win != null);
      link.href = `/api/downloads/${productId}${hasInstaller ? `?os=${os}` : ""}`;
      link.download = "";
      link.click();
    });
  }

  return (
    <>
      <button
        type="button"
        onClick={onClick}
        disabled={pending}
        className="mt-4 flex w-full items-center justify-center gap-2 rounded-lg bg-primary px-4 py-3 text-sm font-medium text-black transition-colors hover:bg-neutral-200 disabled:opacity-50"
      >
        {pending ? <Loader2 size={16} className="animate-spin" /> : <Download size={16} />}
        {t("Télécharger gratuitement", "Download for free")}
      </button>
      {error && (
        <p role="alert" className="mt-3 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm text-red-300">
          {error}
        </p>
      )}
    </>
  );
}
