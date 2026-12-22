"use client";

import { useEffect, useState } from "react";
import { Pause, Play } from "lucide-react";
import { useT } from "@/components/i18n/Prefs";

// Un seul extrait joue à la fois sur toute la page.
let current: { audio?: HTMLAudioElement; owner?: object; stop: () => void } | null = null;

/** Pour un autre lecteur de la page : coupe l'extrait en cours et prend sa place. */
export function claimPlayback(owner: object, stop: () => void) {
  if (current?.owner === owner) return;
  current?.stop();
  current = { owner, stop };
}

/** Le lecteur s'est arrêté : il laisse la place. */
export function releasePlayback(owner: object) {
  if (current?.owner === owner) current = null;
}

export function PreviewButton({ src, label, size = "md" }: { src: string; label: string; size?: "md" | "lg" }) {
  const [playing, setPlaying] = useState(false);
  const t = useT();

  useEffect(() => () => {
    if (current?.audio?.src.endsWith(src)) current.stop();
  }, [src]);

  function toggle(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    if (playing && current) return current.stop();

    current?.stop();
    const audio = new Audio(src);
    const stop = () => {
      audio.pause();
      setPlaying(false);
      if (current?.audio === audio) current = null;
    };
    audio.addEventListener("ended", stop);
    current = { audio, stop };
    audio.play().then(() => setPlaying(true), stop);
  }

  const dims = size === "lg" ? "h-14 w-14" : "h-11 w-11";
  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={playing ? t(`Mettre en pause ${label}`, `Pause ${label}`) : t(`Écouter ${label}`, `Play ${label}`)}
      className={`flex ${dims} shrink-0 items-center justify-center rounded-full bg-white text-black shadow-lg shadow-black/40 transition-transform hover:scale-105`}
    >
      {playing ? <Pause size={size === "lg" ? 22 : 18} fill="currentColor" /> : <Play size={size === "lg" ? 22 : 18} fill="currentColor" className="ml-0.5" />}
    </button>
  );
}
