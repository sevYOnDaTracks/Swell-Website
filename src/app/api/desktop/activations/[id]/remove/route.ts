import { and, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { license, licenseActivation } from "@/db/schema";
import { desktopUser } from "@/lib/desktop";

// Le client libère un de ses ordinateurs pour activer le plugin ailleurs (comme removeMyActivation sur le site).
export async function POST(request: Request, ctx: RouteContext<"/api/desktop/activations/[id]/remove">) {
  const user = await desktopUser(request);
  if (!user) return Response.json({ error: "unauthorized", message: "Reconnecte-toi dans l'app." }, { status: 401 });
  const { id } = await ctx.params;
  const mine = db.select({ id: license.id }).from(license).where(eq(license.userId, user.id));
  const deleted = await db
    .delete(licenseActivation)
    .where(and(eq(licenseActivation.id, id), inArray(licenseActivation.licenseId, mine)))
    .returning({ id: licenseActivation.id });
  if (deleted.length === 0) return Response.json({ error: "license", message: "Cet ordinateur n'est plus enregistré." }, { status: 400 });
  return Response.json({ ok: true });
}
