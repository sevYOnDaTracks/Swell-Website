"use server";

import { eq } from "drizzle-orm";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { desktopToken } from "@/db/schema";
import { auth } from "@/lib/auth";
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

/**
 * Faut-il proposer l'app au compte connecté ? Oui s'il n'a jamais relié Swell Audio Desktop (un jeton révoqué compte :
 * changement de mot de passe ou déconnexion, l'app est installée). Pas avant la confirmation de l'email (sa fenêtre
 * passe d'abord), jamais à l'admin. Renvoie la session, pour n'afficher la fenêtre qu'une fois par connexion.
 */
export async function appPromptState() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return null;
  const { user } = session;
  if ((user.role ?? "user") === "admin" || !user.emailVerified) return null;
  const rows = await db.select({ id: desktopToken.id }).from(desktopToken).where(eq(desktopToken.userId, user.id)).limit(1);
  if (rows.length > 0) return null;
  return { sessionId: session.session.id, userId: user.id, firstName: user.name?.trim().split(/\s+/)[0] || null };
}
