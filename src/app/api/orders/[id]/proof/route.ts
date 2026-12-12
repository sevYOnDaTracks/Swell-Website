import { getCurrentUser } from "@/lib/session";
import { getT } from "@/lib/i18n-server";
import { receiveProof } from "@/lib/proof-upload";

// Le client envoie la capture de son paiement Wave / Orange Money (corps = le fichier, type dans Content-Type).
export async function POST(request: Request, ctx: RouteContext<"/api/orders/[id]/proof">) {
  const [user, t] = await Promise.all([getCurrentUser(), getT()]);
  if (!user) return Response.json({ error: t("Connecte-toi pour envoyer ton justificatif.", "Log in to send your proof of payment.") }, { status: 401 });
  const { id } = await ctx.params;
  return receiveProof(request, user.id, id, t);
}
