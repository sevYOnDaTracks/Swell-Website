"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { BookOpen, ExternalLink, Trash2, Upload } from "lucide-react";
import { useFileUpload } from "./useFileUpload";

/** Mode d'emploi PDF du produit : affiché sur la fiche et dans Swell Audio Desktop. */
export function ManualUpload({ productId, current }: { productId: string; current: string | null }) {
  const input = useRef<HTMLInputElement>(null);
  const router = useRouter();
  const url = `/api/admin/products/${productId}/manual`;
  const { progress, error, upload } = useFileUpload(url);
  const [removing, setRemoving] = useState(false);

  return (
    <div className="rounded-2xl border border-white/5 bg-surface p-5">
      <p className="text-sm font-medium">Mode d&apos;emploi</p>
      <p className="mt-1 text-xs text-muted">Un PDF, lisible par tous depuis la fiche produit et l&apos;app Swell Audio Desktop.</p>

      {current && progress === null && (
        <div className="mt-3 flex items-center gap-3 rounded-lg border border-white/10 bg-background/40 px-3 py-2.5">
          <BookOpen size={18} className="shrink-0 text-muted" />
          <p className="min-w-0 flex-1 truncate text-sm">{current}</p>
          <a
            href={`/api/products/${productId}/manual`}
            target="_blank"
            rel="noopener noreferrer"
            className="rounded-md p-1.5 text-muted hover:bg-white/10 hover:text-foreground"
            aria-label="Ouvrir le mode d'emploi"
            title="Ouvrir"
          >
            <ExternalLink size={15} />
          </a>
          <button
            type="button"
            disabled={removing}
            onClick={async () => {
              if (!confirm("Supprimer le mode d'emploi ?")) return;
              setRemoving(true);
              await fetch(url, { method: "DELETE" });
              setRemoving(false);
              router.refresh();
            }}
            className="rounded-md p-1.5 text-muted hover:bg-white/10 hover:text-foreground disabled:opacity-40"
            aria-label="Supprimer le mode d'emploi"
            title="Supprimer"
          >
            <Trash2 size={15} />
          </button>
        </div>
      )}

      {progress !== null ? (
        <div className="mt-3">
          <div className="h-2 overflow-hidden rounded-full bg-white/10">
            <div className="h-full bg-white transition-[width]" style={{ width: `${progress}%` }} />
          </div>
          <p className="mt-1.5 text-xs text-muted">Envoi en cours… {progress} %</p>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => input.current?.click()}
          className="mt-3 flex w-full items-center gap-2 rounded-lg border border-white/10 px-3 py-2.5 text-sm transition-colors hover:bg-white/5"
        >
          <Upload size={16} className="text-muted" />
          {current ? "Remplacer le PDF" : "Envoyer le PDF"}
        </button>
      )}
      <input
        ref={input}
        type="file"
        accept="application/pdf,.pdf"
        className="sr-only"
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (f) upload(f, { "x-file-name": encodeURIComponent(f.name) });
        }}
      />
      <p className="mt-2 text-xs text-muted">PDF · 100 Mo max.</p>
      {error && <p className="mt-2 text-sm text-red-300">{error}</p>}
    </div>
  );
}
