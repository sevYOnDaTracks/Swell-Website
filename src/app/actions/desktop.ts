"use server";

import { redirect } from "next/navigation";
import { createDesktopToken } from "@/lib/desktop";
import { requireUser } from "@/lib/session";
import { desktopCallback } from "@/lib/desktop-callback";

/** Le client accepte de connecter Swell Audio Desktop : le jeton part vers l'app, sur cet ordinateur (127.0.0.1). */
export async function authorizeDesktop(formData: FormData) {
  const user = await requireUser();
  const callback = desktopCallback(String(formData.get("port") ?? ""), String(formData.get("state") ?? ""));
  if (!callback) redirect("/compte");
  const token = await createDesktopToken(user.id, String(formData.get("device") ?? ""));
  callback.searchParams.set("token", token);
  redirect(callback.toString());
}
