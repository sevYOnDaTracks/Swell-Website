import "server-only";
import { createReadStream } from "node:fs";
import { stat, unlink } from "node:fs/promises";
import path from "node:path";
import { storageDir } from "./storage-root";
import { Readable } from "node:stream";
import { writeStream } from "./storage";

// Fichiers livrés aux acheteurs (packs, installateurs). Stockés hors de
// storage/uploads pour ne jamais être accessibles par une adresse publique :
// le téléchargement passe toujours par une route qui vérifie les droits.
const PRIVATE_DIR = storageDir("private");

export const MAX_DOWNLOAD_BYTES = 2 * 1024 * 1024 * 1024; // 2 Go
export const DOWNLOAD_EXTENSIONS = ["zip", "rar", "7z", "dmg", "pkg", "exe", "msi", "wav", "mp3"] as const;
// Fichiers rendus au client après une séance : audio et archives (stems).
export const SESSION_EXTENSIONS = ["wav", "mp3", "aif", "aiff", "flac", "m4a", "zip", "rar", "7z"] as const;

const FILE_NAME = /^[a-f0-9-]{36}\.(zip|rar|7z|dmg|pkg|exe|msi|wav|mp3|aif|aiff|flac|m4a|pdf)$/;
export const MANUAL_MAX_BYTES = 100 * 1024 * 1024; // 100 Mo

export function extensionOf(originalName: string, allowed: readonly string[] = DOWNLOAD_EXTENSIONS) {
  const ext = originalName.split(".").pop()?.toLowerCase() ?? "";
  return allowed.includes(ext) ? ext : null;
}

export async function savePrivateStream(body: ReadableStream<Uint8Array>, ext: string) {
  const name = `${crypto.randomUUID()}.${ext}`;
  const size = await writeStream(body, path.join(PRIVATE_DIR, name), MAX_DOWNLOAD_BYTES, "2 Go");
  return { name, size };
}

/** Mode d'emploi d'un produit (PDF, 100 Mo max). */
export async function saveManualStream(body: ReadableStream<Uint8Array>) {
  const name = `${crypto.randomUUID()}.pdf`;
  const size = await writeStream(body, path.join(PRIVATE_DIR, name), MANUAL_MAX_BYTES, "100 Mo");
  return { name, size };
}

export async function deletePrivateFile(name: string | null | undefined) {
  if (!name || !FILE_NAME.test(name)) return;
  await unlink(path.join(PRIVATE_DIR, name)).catch(() => {});
}

/** Flux de lecture d'un fichier privé, ou null s'il n'existe pas. */
export async function openPrivateFile(name: string) {
  if (!FILE_NAME.test(name)) return null;
  const file = path.join(PRIVATE_DIR, name);
  try {
    const { size } = await stat(file);
    return { size, stream: Readable.toWeb(createReadStream(file)) as ReadableStream<Uint8Array> };
  } catch {
    return null;
  }
}

/** Taille d'un fichier privé, ou null s'il n'existe pas. */
export async function privateFileSize(name: string) {
  if (!FILE_NAME.test(name)) return null;
  try {
    return (await stat(path.join(PRIVATE_DIR, name))).size;
  } catch {
    return null;
  }
}

/** Flux d'une partie d'un fichier privé (bornes incluses), pour la lecture audio avec avance rapide. */
export function streamPrivateFile(name: string, start: number, end: number) {
  return Readable.toWeb(createReadStream(path.join(PRIVATE_DIR, name), { start, end })) as ReadableStream<Uint8Array>;
}
