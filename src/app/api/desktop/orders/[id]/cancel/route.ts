import { and, eq } from "drizzle-orm";
import { after } from "next/server";
import { db } from "@/db";
import { shopOrder } from "@/db/schema";
import { desktopUser } from "@/lib/desktop";
import { sendOrderEmails } from "@/lib/order-emails";

// Le client annule une de ses commandes en attente depuis l'app (comme cancelMyOrder sur le site).
export async function POST(request: Request, ctx: RouteContext<"/api/desktop/orders/[id]/cancel">) {
  const user = await desktopUser(request);
  if (!user) return Response.json({ error: "unauthorized", message: "Reconnecte-toi dans l'app." }, { status: 401 });
  const { id } = await ctx.params;
  const updated = await db
    .update(shopOrder)
    .set({ status: "cancelled" })
    .where(and(eq(shopOrder.id, id), eq(shopOrder.userId, user.id), eq(shopOrder.status, "pending")))
    .returning({ id: shopOrder.id });
  if (updated.length === 0) return Response.json({ error: "checkout", message: "Cette commande ne peut plus être annulée." }, { status: 400 });
  after(() => sendOrderEmails(id, "cancelled_by_client"));
  return Response.json({ ok: true });
}
