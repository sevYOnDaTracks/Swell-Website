"use client";

import Image from "next/image";
import Link from "next/link";
import { useT } from "@/components/i18n/Prefs";

export function Logo() {
  const t = useT();
  return (
    <Link href="/" className="flex items-center gap-2.5" aria-label={t("Swell — accueil", "Swell — home")}>
      <Image src="/swell-mark.png" alt="" width={347} height={314} priority className="h-7 w-auto" />
      <span className="font-display text-lg font-extrabold tracking-[0.12em]">SWELL</span>
    </Link>
  );
}
