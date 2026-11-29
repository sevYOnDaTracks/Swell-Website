"use server";

import { receivesMarketing, setMarketingConsent } from "@/lib/marketing";
import { eq } from "drizzle-orm";
import { refresh } from "next/cache";
import { db } from "@/db";
import { user } from "@/db/schema";
import { getT } from "@/lib/i18n-server";
import { parsePhoneInput } from "@/lib/phone";
import { requireUser } from "@/lib/session";
import { deleteUpload, saveUpload, UploadError } from "@/lib/storage";

type Result = { error: string } | { ok: true };

const text = (formData: FormData, key: string) => String(formData.get(key) ?? "").trim();

// Les photos envoyées sont servies par /media ; une photo Google reste une URL externe.
const uploadedName = (image: string | null) => (image?.startsWith("/media/") ? image.slice("/media/".length) : null);

/** Âge en années révolues à une date "YYYY-MM-DD". */
function ageOn(birthDate: string, today: Date) {
  const [y, m, d] = birthDate.split("-").map(Number);
  let age = today.getFullYear() - y;
  if (today.getMonth() + 1 < m || (today.getMonth() + 1 === m && today.getDate() < d)) age--;
  return age;
}

export async function updateProfile(formData: FormData): Promise<Result> {
  const me = await requireUser();
  const t = await getT();

  const name = text(formData, "name");
  if (name.length < 2) return { error: t("Indique ton nom (2 caractères minimum).", "Enter your name (2 characters minimum).") };

  const parsedPhone = parsePhoneInput(text(formData, "phoneCode"), text(formData, "phone"));
  if ("error" in parsedPhone) return { error: parsedPhone.error };
  const { phone } = parsedPhone;

  const birthDate = text(formData, "birthDate") || null;
  if (birthDate) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(birthDate) || Number.isNaN(Date.parse(birthDate))) {
      return { error: t("Date de naissance invalide.", "Invalid date of birth.") };
    }
    const age = ageOn(birthDate, new Date());
    if (age < 0 || age > 120) return { error: t("Date de naissance invalide.", "Invalid date of birth.") };
  }

  const [current] = await db.select({ image: user.image }).from(user).where(eq(user.id, me.id));
  let image = current?.image ?? null;

  const avatar = formData.get("avatar");
  if (avatar instanceof File && avatar.size > 0) {
    try {
      image = `/media/${await saveUpload(avatar, "image")}`;
    } catch (e) {
      if (e instanceof UploadError) return { error: e.message };
      throw e;
    }
    await deleteUpload(uploadedName(current?.image ?? null));
  } else if (formData.get("removeAvatar") === "on") {
    await deleteUpload(uploadedName(image));
    image = null;
  }

  await db
    .update(user)
    .set({ name: name.slice(0, 80), phone, birthDate, image })
    .where(eq(user.id, me.id));
  // Emails de nouveautés et de promos : la case suit ce que le client reçoit vraiment.
  const wanted = formData.get("marketing") === "on";
  if (wanted !== (await receivesMarketing(me.id))) await setMarketingConsent(me.id, wanted);
  refresh();
  return { ok: true };
}

/** Marque le mini tutoriel du site comme vu : il ne s'affiche plus, sur aucun appareil. */
export async function completeOnboarding(site: "shop" | "mix" = "shop") {
  const me = await requireUser();
  await db
    .update(user)
    .set(site === "mix" ? { mixOnboardedAt: new Date() } : { onboardedAt: new Date() })
    .where(eq(user.id, me.id));
}
