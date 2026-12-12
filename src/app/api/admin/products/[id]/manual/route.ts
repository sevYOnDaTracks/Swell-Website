import { eq } from "drizzle-orm";
import { revalidateTag } from "next/cache";
import { db } from "@/db";
import { product } from "@/db/schema";
import { getCurrentUser } from "@/lib/session";
import { PRODUCTS_TAG } from "@/lib/shop";
import { deletePrivateFile, MANUAL_MAX_BYTES, saveManualStream } from "@/lib/private-storage";
import { UploadError } from "@/lib/storage";

// Envoi (PUT) et suppression (DELETE) du mode d'emploi PDF d'un produit, réservés à l'admin.

async function findProduct(ctx: RouteContext<"/api/admin/products/[id]/manual">) {
  const user = await getCurrentUser();
  if (user?.role !== "admin") return { denied: true as const };
  const { id } = await ctx.params;
  const [row] = await db.select().from(product).where(eq(product.id, id));
  return { row };
}

export async function PUT(request: Request, ctx: RouteContext<"/api/admin/products/[id]/manual">) {
  const found = await findProduct(ctx);
  if ("denied" in found) return Response.json({ error: "Accès refusé." }, { status: 403 });
  const row = found.row;
  if (!row) return Response.json({ error: "Produit introuvable." }, { status: 404 });

  const originalName = decodeURIComponent(request.headers.get("x-file-name") ?? "").replace(/[/\\]/g, "").slice(0, 200);
  if (!originalName.toLowerCase().endsWith(".pdf")) return Response.json({ error: "Envoie un PDF." }, { status: 400 });
  if (Number(request.headers.get("content-length") ?? 0) > MANUAL_MAX_BYTES) return Response.json({ error: "Fichier trop lourd (100 Mo max)." }, { status: 413 });
  if (!request.body) return Response.json({ error: "Fichier manquant." }, { status: 400 });

  try {
    const { name, size } = await saveManualStream(request.body);
    await db.update(product).set({ manualFile: name, manualName: originalName }).where(eq(product.id, row.id));
    await deletePrivateFile(row.manualFile);
    revalidateTag(PRODUCTS_TAG, { expire: 0 });
    return Response.json({ ok: true, name: originalName, size });
  } catch (e) {
    if (e instanceof UploadError) return Response.json({ error: e.message }, { status: 400 });
    throw e;
  }
}

export async function DELETE(_request: Request, ctx: RouteContext<"/api/admin/products/[id]/manual">) {
  const found = await findProduct(ctx);
  if ("denied" in found) return Response.json({ error: "Accès refusé." }, { status: 403 });
  if (!found.row?.manualFile) return Response.json({ ok: true });
  await db.update(product).set({ manualFile: null, manualName: null }).where(eq(product.id, found.row.id));
  await deletePrivateFile(found.row.manualFile);
  revalidateTag(PRODUCTS_TAG, { expire: 0 });
  return Response.json({ ok: true });
}
