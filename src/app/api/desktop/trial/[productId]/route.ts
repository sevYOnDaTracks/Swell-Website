import { desktopUser } from "@/lib/desktop";
import { hasConfirmedEmail } from "@/lib/session";
import { beginTrial } from "@/lib/trials";

// Lance l'essai d'un plugin depuis l'app (mêmes règles et même email que sur le site).
export async function POST(request: Request, ctx: RouteContext<"/api/desktop/trial/[productId]">) {
  const user = await desktopUser(request);
  if (!user) return Response.json({ error: "unauthorized", message: "Reconnecte-toi dans l'app." }, { status: 401 });
  if (!hasConfirmedEmail(user)) return Response.json({ error: "email_unverified", message: "Confirme ton adresse email pour lancer l'essai." }, { status: 403 });
  const { productId } = await ctx.params;
  const result = await beginTrial(user, productId, "fr");
  if ("error" in result) return Response.json({ error: "trial", message: result.error }, { status: 400 });
  return Response.json({ ok: true });
}
