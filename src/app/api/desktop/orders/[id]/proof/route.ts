import { desktopUser } from "@/lib/desktop";
import { makeT } from "@/lib/i18n";
import { receiveProof } from "@/lib/proof-upload";

// Capture du paiement mobile money envoyée depuis Swell Audio Desktop (même traitement que sur le site).
export async function POST(request: Request, ctx: RouteContext<"/api/desktop/orders/[id]/proof">) {
  const user = await desktopUser(request);
  if (!user) return Response.json({ error: "Reconnecte-toi dans l'app." }, { status: 401 });
  const { id } = await ctx.params;
  return receiveProof(request, user.id, id, makeT("fr"));
}
