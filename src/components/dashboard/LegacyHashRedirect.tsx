"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

// Anciens liens des plugins (« Où trouver ma clé ? » → /compte#achats) : les clés sont dans Mes plugins.
const HASHES: Record<string, string> = { "#achats": "/compte/plugins" };

export function LegacyHashRedirect() {
  const router = useRouter();
  useEffect(() => {
    const to = HASHES[window.location.hash];
    if (to) router.replace(to);
  }, [router]);
  return null;
}
