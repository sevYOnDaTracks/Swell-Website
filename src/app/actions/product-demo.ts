"use server";

import { eq } from "drizzle-orm";
import { refresh, updateTag } from "next/cache";
import { db } from "@/db";
import { product } from "@/db/schema";
import {
  DEMO_LICENSES,
  DEMO_MAX_GAP,
  DEMO_MAX_MB,
  DEMO_MAX_SECONDS,
  DEMO_MIN_SECONDS,
  DEMO_PEAKS,
  demoColorOk,
  hasBuiltInDemo,
  type DemoSound,
  type ProductDemo,
} from "@/lib/product-demo";
import { requireAdmin } from "@/lib/session";
import { PRODUCTS_TAG } from "@/lib/shop";
import { deleteUpload, saveUpload, UploadError } from "@/lib/storage";

const AUDIO_FILE = /^[a-f0-9-]{36}\.(mp3|wav|ogg)$/;
const str = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

const validSound = (s: DemoSound) =>
  AUDIO_FILE.test(s.file) &&
  s.duration >= DEMO_MIN_SECONDS &&
  s.duration <= DEMO_MAX_SECONDS + 0.1 &&
  Number.isFinite(s.db) &&
  Array.isArray(s.peaks) &&
  s.peaks.length === DEMO_PEAKS &&
  s.peaks.every((p) => Number.isInteger(p) && p >= 0 && p <= 100);

const cleanSound = ({ file, duration, peaks, db }: DemoSound): DemoSound => ({ file, duration, peaks, db });

/** Enregistre la démo « sans / avec » d'un plugin. */
export async function saveProductDemo(id: string, input: ProductDemo): Promise<{ ok: true } | { error: string }> {
  await requireAdmin();
  const [row] = await db.select({ slug: product.slug, type: product.type, demo: product.demo }).from(product).where(eq(product.id, id));
  if (!row || row.type !== "vst") return { error: "Plugin introuvable." };

  const { raw, wet } = input;
  const builtIn = hasBuiltInDemo(row.slug) && !raw && !wet;
  if (!demoColorOk(input.color)) return { error: "Couleur trop sombre : choisis-la plus claire." };
  if (!!raw !== !!wet || (input.enabled && !raw && !builtIn)) return { error: "Il faut les deux sons, sans et avec le plugin." };
  if (raw && wet) {
    if (!validSound(raw) || !validSound(wet)) return { error: "Son invalide : envoie-le à nouveau." };
    if (Math.abs(raw.duration - wet.duration) > DEMO_MAX_GAP) return { error: "Les deux sons n'ont pas la même durée." };
  }
  const creditUrl = str(input.creditUrl, 300);
  if (creditUrl && !/^https:\/\/[^\s]+$/.test(creditUrl)) return { error: "Lien du crédit invalide : une adresse https." };
  const license = Object.hasOwn(DEMO_LICENSES, input.license) ? input.license : "";
  const credit = str(input.credit, 120);
  if (license.startsWith("by") && !credit) return { error: "La licence choisie oblige à citer l'auteur du son." };

  const demo: ProductDemo = {
    enabled: !!input.enabled,
    color: input.color.toLowerCase(),
    raw: raw && cleanSound(raw),
    wet: wet && cleanSound(wet),
    rawLabel: str(input.rawLabel, 20) || "Son brut",
    note: str(input.note, 120),
    credit,
    creditUrl,
    license,
    en: { rawLabel: str(input.en?.rawLabel, 20), note: str(input.en?.note, 120), credit: str(input.en?.credit, 120) },
  };
  await db.update(product).set({ demo }).where(eq(product.id, id));

  // Les sons remplacés ne servent plus.
  const kept = [demo.raw?.file, demo.wet?.file];
  await Promise.all([row.demo?.raw?.file, row.demo?.wet?.file].filter((f) => f && !kept.includes(f)).map(deleteUpload));
  updateTag(PRODUCTS_TAG);
  refresh();
  return { ok: true };
}

/** Son d'une démo (envoyé seul, avant l'enregistrement). */
export async function uploadDemoSound(formData: FormData): Promise<{ file: string } | { error: string }> {
  await requireAdmin();
  const file = formData.get("audio");
  if (!(file instanceof File) || file.size === 0) return { error: "Choisis un son." };
  if (file.size > DEMO_MAX_MB * 1024 * 1024) return { error: `Son trop lourd (${DEMO_MAX_MB} Mo max) : exporte-le en MP3.` };
  try {
    return { file: await saveUpload(file, "audio") };
  } catch (e) {
    if (e instanceof UploadError) return { error: e.message };
    throw e;
  }
}
