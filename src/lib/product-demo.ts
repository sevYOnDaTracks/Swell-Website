// Démo d'un plugin (sans dépendance serveur : lu aussi dans l'admin) : le même passage sans puis avec
// le plugin, à écouter sur sa fiche avant d'acheter.
import { LEAD_RAW_PEAKS, LEAD_WET_PEAKS } from "./lead-demo-peaks";
import { mediaUrl } from "./shop-format";

// Un son : le fichier envoyé, sa durée, sa forme d'onde (hauteurs de 0 à 100) et son volume moyen, calculés dans l'admin à l'envoi.
export type DemoSound = { file: string; duration: number; peaks: number[]; db: number };

export const DEMO_LICENSES = {
  "": null,
  cc0: { label: "CC0", url: "https://creativecommons.org/publicdomain/zero/1.0/" },
  "by-3": { label: "CC BY 3.0", url: "https://creativecommons.org/licenses/by/3.0/" },
  "by-4": { label: "CC BY 4.0", url: "https://creativecommons.org/licenses/by/4.0/" },
} as const;
export type DemoLicense = keyof typeof DEMO_LICENSES;

export type ProductDemo = {
  enabled: boolean;
  color: string;
  raw: DemoSound | null;
  wet: DemoSound | null;
  // Bouton du son sans plugin : « Voix brute », « Boucle brute »...
  rawLabel: string;
  // Réglages utilisés, en petit sous l'extrait.
  note: string;
  credit: string;
  creditUrl: string;
  license: DemoLicense;
  en: { rawLabel: string; note: string; credit: string };
};

export const DEMO_PEAKS = 160;
export const DEMO_MIN_SECONDS = 4;
export const DEMO_MAX_SECONDS = 20;
// Écart de durée toléré entre les deux sons.
export const DEMO_MAX_GAP = 0.15;
export const DEMO_MAX_MB = 3;

export const BLANK_DEMO: ProductDemo = {
  enabled: true,
  color: "#ffffff",
  raw: null,
  wet: null,
  rawLabel: "Son brut",
  note: "",
  credit: "",
  creditUrl: "",
  license: "",
  en: { rawLabel: "", note: "", credit: "" },
};

// Swell Lead a une démo livrée avec le site, tant qu'aucun son n'est envoyé dans l'admin.
const LEAD_SLUG = "swell-lead";
const LEAD_DEMO: ProductDemo = {
  ...BLANK_DEMO,
  color: "#ff4d8d",
  rawLabel: "Voix brute",
  note: "Compression 60 %, volume non égalisé.",
  credit: "« City Life (Pella) » par donnieozone",
  creditUrl: "https://ccmixter.org/files/donnieozone/46692",
  license: "by-3",
  en: { rawLabel: "Raw voice", note: "Compression 60%, volume not matched.", credit: "“City Life (Pella)” by donnieozone" },
};
export const hasBuiltInDemo = (slug: string) => slug === LEAD_SLUG;

/** Les réglages de la démo d'un plugin : ceux de l'admin, sinon ceux livrés avec le site. */
export const demoSettings = (slug: string, saved: ProductDemo | null): ProductDemo | null => saved ?? (hasBuiltInDemo(slug) ? LEAD_DEMO : null);

export type PlayerSound = { url: string; offset: number; peaks: number[] };

/** Les deux sons à jouer, ou null s'ils manquent. */
export function demoSounds(slug: string, demo: Pick<ProductDemo, "raw" | "wet">): { raw: PlayerSound; wet: PlayerSound; duration: number } | null {
  if (demo.raw && demo.wet) {
    return {
      raw: { url: mediaUrl(demo.raw.file), offset: 0, peaks: demo.raw.peaks },
      wet: { url: mediaUrl(demo.wet.file), offset: 0, peaks: demo.wet.peaks },
      duration: Math.min(demo.raw.duration, demo.wet.duration),
    };
  }
  if (demo.raw || demo.wet || !hasBuiltInDemo(slug)) return null;
  // Un seul fichier : 12 secondes de voix brute, puis les mêmes 12 secondes avec Swell Lead.
  const url = "/demos/swell-lead-voix.mp3";
  return { raw: { url, offset: 0, peaks: LEAD_RAW_PEAKS }, wet: { url, offset: 12, peaks: LEAD_WET_PEAKS }, duration: 12 };
}

/** Vrai si la couleur (#rrggbb) reste lisible sur le fond noir et sous un texte noir. */
export function demoColorOk(hex: string) {
  if (!/^#[0-9a-f]{6}$/i.test(hex)) return false;
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b >= 0.18;
}
