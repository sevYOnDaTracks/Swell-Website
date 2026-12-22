"use client";

import Link from "next/link";
import { useRef, useState, useTransition } from "react";
import { ExternalLink, Loader2, Music, X } from "lucide-react";
import { saveProductDemo, uploadDemoSound } from "@/app/actions/product-demo";
import { DemoPlayer } from "@/components/shop/DemoPlayer";
import {
  BLANK_DEMO,
  DEMO_LICENSES,
  DEMO_MAX_GAP,
  DEMO_MAX_MB,
  DEMO_MAX_SECONDS,
  DEMO_MIN_SECONDS,
  DEMO_PEAKS,
  demoColorOk,
  demoSettings,
  demoSounds,
  hasBuiltInDemo,
  type DemoLicense,
  type DemoSound,
  type ProductDemo,
} from "@/lib/product-demo";

const field =
  "mt-1.5 block w-full rounded-lg border border-white/10 bg-background/60 px-3 py-2 text-sm outline-none transition-colors placeholder:text-muted focus:border-white/50";
const seconds = (n: number) => `${n.toLocaleString("fr-FR", { maximumFractionDigits: 2 })} s`;

/** Lit le son dans le navigateur : sa durée, sa forme d'onde et son volume moyen. */
async function analyse(file: File): Promise<Omit<DemoSound, "file">> {
  const buffer = await new OfflineAudioContext(1, 1, 44100).decodeAudioData(await file.arrayBuffer());
  const channels = Array.from({ length: buffer.numberOfChannels }, (_, c) => buffer.getChannelData(c));
  const peaks: number[] = [];
  let energy = 0;
  for (let i = 0; i < DEMO_PEAKS; i++) {
    const from = Math.floor((i * buffer.length) / DEMO_PEAKS);
    const to = Math.floor(((i + 1) * buffer.length) / DEMO_PEAKS);
    let peak = 0;
    for (const data of channels) {
      for (let k = from; k < to; k++) {
        const v = Math.abs(data[k]);
        if (v > peak) peak = v;
        energy += v * v;
      }
    }
    peaks.push(Math.min(100, Math.round(peak * 100)));
  }
  const rms = Math.sqrt(energy / (buffer.length * channels.length));
  return { duration: buffer.duration, peaks, db: Math.round(20 * Math.log10(Math.max(rms, 1e-5)) * 10) / 10 };
}

function SoundField({ label, value, onChange }: { label: string; value: DemoSound | null; onChange: (v: DemoSound | null) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, start] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function pick(file: File) {
    setError(null);
    if (file.size > DEMO_MAX_MB * 1024 * 1024) return setError(`Trop lourd (${DEMO_MAX_MB} Mo max) : exporte-le en MP3.`);
    start(async () => {
      let info;
      try {
        info = await analyse(file);
      } catch {
        return setError("Ce fichier n'est pas un son lisible. Essaie en MP3 ou en WAV.");
      }
      if (info.duration < DEMO_MIN_SECONDS || info.duration > DEMO_MAX_SECONDS) {
        return setError(`Ce son dure ${seconds(info.duration)} : il faut entre ${DEMO_MIN_SECONDS} et ${DEMO_MAX_SECONDS} secondes.`);
      }
      const data = new FormData();
      data.set("audio", file);
      const result = await uploadDemoSound(data);
      if ("error" in result) return setError(result.error);
      onChange({ ...info, file: result.file });
    });
  }

  return (
    <div className="rounded-xl border border-white/10 px-4 py-3 text-sm">
      <p className="font-medium">{label}</p>
      <p className="mt-0.5 text-xs text-muted">{value ? `${seconds(value.duration)} · volume moyen ${value.db.toLocaleString("fr-FR")} dB` : "Aucun son"}</p>
      <input
        ref={input}
        type="file"
        accept="audio/mpeg,audio/wav,audio/x-wav,audio/ogg"
        aria-label={label}
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) pick(f);
          e.target.value = "";
        }}
      />
      <div className="mt-2 flex items-center gap-2">
        <button type="button" onClick={() => input.current?.click()} disabled={busy} className="inline-flex items-center gap-2 rounded-lg border border-white/10 px-3 py-2 hover:bg-white/5 disabled:opacity-50">
          {busy ? <Loader2 size={15} className="animate-spin" /> : <Music size={15} />} {value ? "Changer" : "Envoyer"}
        </button>
        {value && (
          <button type="button" onClick={() => onChange(null)} aria-label={`Retirer : ${label}`} className="rounded-lg p-2 text-muted hover:bg-white/5 hover:text-foreground">
            <X size={16} />
          </button>
        )}
      </div>
      {error && (
        <p role="alert" className="mt-2 text-red-400">
          {error}
        </p>
      )}
    </div>
  );
}

/** Ce que l'écart entre les deux sons veut dire pour l'écoute. */
function PairCheck({ raw, wet }: { raw: DemoSound; wet: DemoSound }) {
  const gap = Math.abs(raw.duration - wet.duration);
  const louder = Math.round((wet.db - raw.db) * 10) / 10;
  if (gap > DEMO_MAX_GAP) {
    return <p className="text-sm text-red-400">Les deux sons n&apos;ont pas la même durée ({seconds(gap)} d&apos;écart). Exporte exactement le même passage, sinon la bascule sera décalée.</p>;
  }
  if (Math.abs(louder) > 2) {
    return (
      <p className="text-sm text-amber-300">
        Le son avec le plugin est {Math.abs(louder).toLocaleString("fr-FR")} dB plus {louder > 0 ? "fort" : "faible"}. Rapproche les volumes, ou écris « volume non égalisé » dans les réglages.
      </p>
    );
  }
  return <p className="text-sm text-muted">Même durée et volumes proches : c&apos;est bon.</p>;
}

/** Démo « sans / avec » d'un plugin, enregistrée à part du reste de la fiche. */
export function ProductDemoForm({ id, name, slug, saved }: { id: string; name: string; slug: string; saved: ProductDemo | null }) {
  const [baseline, setBaseline] = useState<ProductDemo>(demoSettings(slug, saved) ?? BLANK_DEMO);
  const [demo, setDemo] = useState(baseline);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [saving, startSave] = useTransition();
  // Un envoi peut finir après une autre modification : on ne change que les champs concernés.
  const set = (change: Partial<ProductDemo>) => {
    setMessage(null);
    setDemo((d) => ({ ...d, ...change }));
  };
  const dirty = JSON.stringify(demo) !== JSON.stringify(baseline);
  const sounds = demoSounds(slug, demo);

  function save() {
    setMessage(null);
    startSave(async () => {
      const result = await saveProductDemo(id, demo);
      if ("error" in result) return setMessage({ ok: false, text: result.error });
      setBaseline(demo);
      setMessage({ ok: true, text: "Démo enregistrée." });
    });
  }

  return (
    <section aria-labelledby="demo-titre" className="mt-8 rounded-2xl border border-white/10 bg-surface">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-white/10 px-5 py-4">
        <div>
          <h2 id="demo-titre" className="font-semibold">
            Démo à écouter : sans / avec
          </h2>
          <p className="mt-0.5 text-sm text-muted">Le même passage sans puis avec {name}, à écouter sur la fiche juste avant le prix. Elle remplace l&apos;extrait simple.</p>
        </div>
        <label className="flex cursor-pointer items-center gap-2 text-sm">
          <input type="checkbox" checked={demo.enabled} onChange={(e) => set({ enabled: e.target.checked })} className="h-4 w-4 accent-white" />
          Afficher sur la fiche
        </label>
      </div>

      <div className="grid grid-cols-1 gap-6 p-5 lg:grid-cols-2">
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <SoundField label="Son sans le plugin" value={demo.raw} onChange={(raw) => set({ raw })} />
            <SoundField label="Son avec le plugin" value={demo.wet} onChange={(wet) => set({ wet })} />
          </div>
          <p className="text-xs text-muted">
            Le même passage exporté deux fois, même départ et même durée : 8 à 12 secondes conseillées ({DEMO_MIN_SECONDS} à {DEMO_MAX_SECONDS} acceptées), en MP3 de préférence, {DEMO_MAX_MB} Mo max.
            {hasBuiltInDemo(slug) && !demo.raw && !demo.wet && " Sans son envoyé, la fiche garde l'extrait livré avec le site."}
          </p>
          {demo.raw && demo.wet && <PairCheck raw={demo.raw} wet={demo.wet} />}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-[minmax(0,1fr)_90px]">
            <label className="block text-sm">
              <span className="font-medium">Bouton du son brut</span>
              <input value={demo.rawLabel} onChange={(e) => set({ rawLabel: e.target.value })} maxLength={20} placeholder="Voix brute, Boucle brute…" className={field} />
            </label>
            <label className="block text-sm">
              <span className="font-medium">Couleur</span>
              <input type="color" value={demo.color} onChange={(e) => set({ color: e.target.value })} className={`${field} h-[38px] cursor-pointer p-1`} />
            </label>
          </div>
          {!demoColorOk(demo.color) && <p className="text-sm text-red-400">Couleur trop sombre : on ne la verra pas sur le fond noir.</p>}
          <label className="block text-sm">
            <span className="font-medium">Réglages (en petit)</span>
            <input value={demo.note} onChange={(e) => set({ note: e.target.value })} maxLength={120} placeholder="Preset Rap, volume égalisé." className={field} />
          </label>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-[minmax(0,1fr)_130px]">
            <label className="block text-sm">
              <span className="font-medium">Crédit du son</span>
              <input value={demo.credit} onChange={(e) => set({ credit: e.target.value })} maxLength={120} placeholder="Vide si c'est ta voix ou ta prod" className={field} />
            </label>
            <label className="block text-sm">
              <span className="font-medium">Licence</span>
              <select value={demo.license} onChange={(e) => set({ license: e.target.value as DemoLicense })} className={`${field} [color-scheme:dark]`}>
                {Object.entries(DEMO_LICENSES).map(([k, l]) => (
                  <option key={k} value={k}>
                    {l?.label ?? "Aucune"}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <label className="block text-sm">
            <span className="font-medium">Lien du crédit</span>
            <input value={demo.creditUrl} onChange={(e) => set({ creditUrl: e.target.value })} placeholder="https://…" className={field} />
          </label>
          <details className="rounded-xl border border-white/10 px-4 py-3 text-sm">
            <summary className="cursor-pointer font-medium">
              Texte anglais <span className="font-normal text-muted">(facultatif · vide = texte français)</span>
            </summary>
            <div className="mt-3 space-y-3">
              {(
                [
                  ["rawLabel", "Bouton du son brut", 20],
                  ["note", "Réglages", 120],
                  ["credit", "Crédit du son", 120],
                ] as const
              ).map(([key, label, max]) => (
                <label key={key} className="block">
                  <span className="text-xs text-muted">{label}</span>
                  <input value={demo.en[key]} onChange={(e) => set({ en: { ...demo.en, [key]: e.target.value } })} maxLength={max} className={field} />
                </label>
              ))}
            </div>
          </details>
        </div>

        <div>
          <p className="text-sm font-medium">Aperçu</p>
          <div className="mt-1.5 rounded-2xl border border-white/10 bg-background p-5">
            {sounds ? (
              <DemoPlayer key={`${sounds.raw.url}-${sounds.wet.url}`} raw={sounds.raw} wet={sounds.wet} duration={sounds.duration} color={demo.color} rawLabel={demo.rawLabel || "Son brut"} plugin={name}>
                {demo.note && <p>{demo.note}</p>}
              </DemoPlayer>
            ) : (
              <p className="py-10 text-center text-sm text-muted">Envoie les deux sons pour écouter le résultat.</p>
            )}
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-end gap-3 border-t border-white/10 px-5 py-4">
        {message && (
          <p role={message.ok ? "status" : "alert"} className={`text-sm ${message.ok ? "text-muted" : "text-red-400"}`}>
            {message.text}
          </p>
        )}
        <Link href={`/boutique/${slug}`} target="_blank" className="inline-flex items-center gap-1 text-sm text-muted hover:text-foreground">
          Voir la fiche <ExternalLink size={13} />
        </Link>
        <button type="button" onClick={save} disabled={saving || !dirty} className="inline-flex items-center gap-2 rounded-lg bg-primary px-5 py-2 text-sm font-medium text-black hover:bg-neutral-200 disabled:opacity-50">
          {saving && <Loader2 size={16} className="animate-spin" />} Enregistrer la démo
        </button>
      </div>
    </section>
  );
}
