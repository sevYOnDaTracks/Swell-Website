import { and, eq } from "drizzle-orm";
import { after } from "next/server";
import { db } from "@/db";
import { shopOrder } from "@/db/schema";
import { sendOrderEmails } from "@/lib/order-emails";
import { isMobileMethod } from "@/lib/payments";
import { deleteProof, PROOF_TYPES, saveProof } from "@/lib/proofs";
import { getCurrentUser } from "@/lib/session";
import { getT } from "@/lib/i18n-server";
import { UploadError } from "@/lib/storage";

// Le client envoie la capture de son paiement Wave / Orange Money (corps = le fichier, type dans Content-Type).
export async function POST(request: Request, ctx: RouteContext<"/api/orders/[id]/proof">) {
  const [user, t] = await Promise.all([getCurrentUser(), getT()]);
  if (!user) return Response.json({ error: t("Connecte-toi pour envoyer ton justificatif.", "Log in to send your proof of payment.") }, { status: 401 });

  const { id } = await ctx.params;
  const [order] = await db.select().from(shopOrder).where(and(eq(shopOrder.id, id), eq(shopOrder.userId, user.id)));
  if (!order) return Response.json({ error: t("Commande introuvable.", "Order not found.") }, { status: 404 });
  if (order.status !== "pending" || !isMobileMethod(order.method)) {
    return Response.json({ error: t("Cette commande n'attend pas de justificatif.", "This order isn't waiting for a proof of payment.") }, { status: 400 });
  }

  const ext = PROOF_TYPES[(request.headers.get("content-type") ?? "").split(";")[0].trim()];
  if (!ext) return Response.json({ error: t("Envoie une capture en JPG, PNG, WebP ou un PDF.", "Send a screenshot as JPG, PNG, WebP or a PDF.") }, { status: 400 });
  if (!request.body) return Response.json({ error: t("Fichier manquant.", "File missing.") }, { status: 400 });

  try {
    const name = await saveProof(request.body, ext);
    await db.update(shopOrder).set({ proofFile: name, proofSentAt: new Date() }).where(eq(shopOrder.id, order.id));
    await deleteProof(order.proofFile);
    after(() => sendOrderEmails(order.id, "proof"));
    return Response.json({ ok: true });
  } catch (e) {
    if (e instanceof UploadError) {
      // Messages de src/lib/storage.ts (en français) : traduits ici pour le client anglophone.
      const en = e.message.startsWith("Fichier trop lourd")
        ? e.message.replace("Fichier trop lourd", "File too large").replace(/(\d) Mo\b/, "$1 MB")
        : e.message === "Fichier vide."
          ? "Empty file."
          : e.message;
      return Response.json({ error: t(e.message, en) }, { status: 400 });
    }
    throw e;
  }
}
