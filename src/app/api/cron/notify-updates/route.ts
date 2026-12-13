import { inArray } from "drizzle-orm";
import { db } from "@/db";
import { product } from "@/db/schema";
import { notifyProductUpdates } from "@/lib/update-notifications";

// Annonce d'un coup les nouvelles versions de plusieurs produits : un seul mail par client.
// En-tête Authorization: Bearer <CRON_SECRET>. Corps JSON : { slugs: string[], dryRun?, intro? }.
export async function POST(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return new Response("Accès refusé", { status: 401 });
  }
  const body = (await request.json().catch(() => ({}))) as { slugs?: string[]; dryRun?: boolean; intro?: string };
  const slugs = Array.isArray(body.slugs) ? body.slugs.filter((s) => typeof s === "string") : [];
  if (slugs.length === 0) return Response.json({ error: "slugs manquants" }, { status: 400 });
  const rows = await db.select({ id: product.id }).from(product).where(inArray(product.slug, slugs));
  const result = await notifyProductUpdates(
    rows.map((r) => r.id),
    { dryRun: Boolean(body.dryRun), intro: typeof body.intro === "string" ? body.intro.slice(0, 600) : undefined },
  );
  return Response.json(result);
}
