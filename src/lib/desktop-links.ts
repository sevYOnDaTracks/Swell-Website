// Versions publiées de Swell Audio Desktop (scripts/release.sh du dépôt de l'app), servies par Nginx sous /swell-desktop/.
// Sans "server-only" : la fenêtre AppPrompt (côté client) s'en sert aussi.
export const DESKTOP_DOWNLOADS = {
  macArm: "/swell-desktop/Swell-Audio-latest-arm64.dmg",
  macIntel: "/swell-desktop/Swell-Audio-latest-x64.dmg",
  windows: "/swell-desktop/Swell-Audio-Setup-latest.exe",
} as const;
