import { Star } from "lucide-react";
import type { Lang } from "@/lib/i18n";

/** Note en étoiles (lecture seule), demi-étoiles arrondies à l'étoile la plus proche. */
export function Stars({ value, size = 16, lang = "fr" }: { value: number; size?: number; lang?: Lang }) {
  const full = Math.round(value);
  return (
    <span className="inline-flex items-center gap-0.5" role="img" aria-label={lang === "en" ? `${value.toLocaleString("en-GB")} out of 5` : `${value.toLocaleString("fr-FR")} sur 5`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <Star key={i} size={size} className={i <= full ? "fill-amber-400 text-amber-400" : "text-white/20"} aria-hidden />
      ))}
    </span>
  );
}
