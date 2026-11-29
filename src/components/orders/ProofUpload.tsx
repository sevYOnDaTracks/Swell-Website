"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Loader2, Upload } from "lucide-react";
import { useT } from "@/components/i18n/Prefs";

/** Envoi de la capture du paiement mobile money : l'admin la vérifie puis valide la commande. */
export function ProofUpload({ orderId, sentAt }: { orderId: string; sentAt: Date | null }) {
  const router = useRouter();
  const t = useT();
  const input = useRef<HTMLInputElement>(null);
  const [status, setStatus] = useState<"idle" | "sending" | "sent" | "error">(sentAt ? "sent" : "idle");
  const [error, setError] = useState<string | null>(null);

  async function send(file: File) {
    setStatus("sending");
    setError(null);
    const res = await fetch(`/api/orders/${orderId}/proof`, { method: "POST", headers: { "Content-Type": file.type }, body: file });
    if (res.ok) {
      setStatus("sent");
      router.refresh();
      return;
    }
    const body = await res.json().catch(() => ({}));
    setError(body.error ?? t("L'envoi a échoué, réessaie.", "The upload failed, try again."));
    setStatus("error");
  }

  return (
    <div className="mt-3">
      <input
        ref={input}
        type="file"
        accept="image/jpeg,image/png,image/webp,application/pdf"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) void send(file);
          e.target.value = "";
        }}
      />
      {status === "sent" ? (
        <div className="flex flex-wrap items-center gap-3 rounded-lg border border-white/15 bg-white/[0.04] px-3 py-2.5 text-sm">
          <CheckCircle2 size={16} className="shrink-0" />
          <span className="flex-1">
            {t(
              "Justificatif envoyé : je vérifie le paiement et je valide ta commande.",
              "Proof sent: I'll check the payment and confirm your order.",
            )}
          </span>
          <button type="button" onClick={() => input.current?.click()} className="text-xs text-muted underline underline-offset-2 hover:text-foreground">
            {t("Changer", "Change")}
          </button>
        </div>
      ) : (
        <button
          type="button"
          disabled={status === "sending"}
          onClick={() => input.current?.click()}
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-medium text-black transition-colors hover:bg-neutral-200 disabled:opacity-50"
        >
          {status === "sending" ? <Loader2 size={16} className="animate-spin" /> : <Upload size={16} />}
          {t("J'ai payé : envoyer la capture", "I've paid: send the screenshot")}
        </button>
      )}
      {error && <p className="mt-2 text-xs text-red-300">{error}</p>}
    </div>
  );
}
