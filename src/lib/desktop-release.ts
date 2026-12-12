import "server-only";
import { readFile } from "node:fs/promises";
import path from "node:path";

// Versions publiées de Swell Audio Desktop (scripts/release.sh du dépôt de l'app), servies par Nginx sous /swell-desktop/.
export const DESKTOP_DOWNLOADS = {
  macArm: "/swell-desktop/Swell-Audio-latest-arm64.dmg",
  macIntel: "/swell-desktop/Swell-Audio-latest-x64.dmg",
  windows: "/swell-desktop/Swell-Audio-Setup-latest.exe",
} as const;

/** Version en ligne, lue dans latest.yml à côté des fichiers (null si absente). */
export async function desktopVersion() {
  const root = process.env.STORAGE_DIR;
  if (!root) return null;
  try {
    const yml = await readFile(path.join(root, "desktop", "latest.yml"), "utf8");
    return /^version:\s*([0-9A-Za-z.+-]{1,20})\s*$/m.exec(yml)?.[1] ?? null;
  } catch {
    return null;
  }
}
