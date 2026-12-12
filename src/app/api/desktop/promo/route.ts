import { and, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { product } from "@/db/schema";
import { desktopUser } from "@/lib/desktop";
import { getMassSale } from "@/lib/mass-sale";
import { resolvePromo } from "@/lib/promos";
import { withSalePrice } from "@/lib/shop-format";

// GET ?code=…&ids=a,b → { code, discountCents } ou { message } : aperçu de la remise avant de commander.
export async function GET(request: Request) {
  const user = await desktopUser(request);
  if (!user) return Response.json({ error: "unauthorized", message: "Reconnecte-toi dans l'app." }, { status: 401 });
  const params = new URL(request.url).searchParams;
  const ids = (params.get("ids") ?? "").split(",").filter(Boolean).slice(0, 50);
  const code = (params.get("code") ?? "").slice(0, 40);
  if (!code || ids.length === 0) return Response.json({ error: "bad_request", message: "Code ou panier manquant." }, { status: 400 });

  const now = Date.now();
  const mass = await getMassSale();
  const rows = await db.select().from(product).where(and(inArray(product.id, ids), eq(product.published, true)));
  const subtotal = rows.map((p) => withSalePrice(p, now, mass)).reduce((sum, p) => sum + p.priceCents, 0);
  const promo = await resolvePromo(code, subtotal, user.id, "fr");
  if ("error" in promo) return Response.json({ error: "promo", message: promo.error }, { status: 400 });
  return Response.json({ code: promo.code, discountCents: promo.discountCents });
}
