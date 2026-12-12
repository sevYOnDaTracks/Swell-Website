// Adresse de retour vers Swell Audio Desktop : toujours l'ordinateur lui-même (127.0.0.1), jamais un autre site.
export function desktopCallback(port: string, state: string) {
  const p = Number(port);
  if (!Number.isInteger(p) || p < 1024 || p > 65535 || !/^[A-Za-z0-9_-]{16,128}$/.test(state)) return null;
  const url = new URL(`http://127.0.0.1:${p}/callback`);
  url.searchParams.set("state", state);
  return url;
}
