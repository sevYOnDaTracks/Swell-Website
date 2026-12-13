import { eq } from "drizzle-orm";
import { db } from "@/db";
import { product } from "@/db/schema";
import { DESKTOP_TYPES, desktopUser, installerVersion } from "@/lib/desktop";
import { hasActiveTrial } from "@/lib/licenses";
import { hasPurchased } from "@/lib/orders";
import { openPrivateFile } from "@/lib/private-storage";
import { hasConfirmedEmail } from "@/lib/session";
import { hasProductAccess } from "@/lib/subscriptions";

// Fichier d'un produit pour Swell Audio Desktop, mêmes droits que /api/downloads :
// l'installateur d'un plugin (?os=mac|win), ou l'archive d'un son (drum kit, sample pack, preset).
export async function GET(request: Request, ctx: RouteContext<"/api/desktop/download/[productId]">) {
  const user = await desktopUser(request);
  if (!user) return Response.json({ error: "unauthorized", message: "Reconnecte-toi dans l'app." }, { status: 401 });
  if (!hasConfirmedEmail(user)) {
    return Response.json({ error: "email_unverified", message: "Confirme ton adresse email pour télécharger." }, { status: 403 });
  }

  const { productId } = await ctx.params;
  const [row] = await db.select().from(product).where(eq(product.id, productId));
  if (!row || !DESKTOP_TYPES.has(row.type)) return Response.json({ error: "not_found", message: "Produit introuvable." }, { status: 404 });
  const isPlugin = row.type === "vst";

  const allowed =
    user.role === "admin" ||
    (await hasPurchased(user.id, productId)) ||
    (isPlugin && (await hasActiveTrial(user.id, productId))) ||
    (isPlugin && row.published && (await hasProductAccess(user.id, row.id)));
  if (!allowed) return Response.json({ error: "forbidden", message: "Ce produit n'est pas dans ta bibliothèque." }, { status: 403 });

  const os = new URL(request.url).searchParams.get("os");
  const choice = !isPlugin
    ? { file: row.downloadFile, name: row.downloadName }
    : os === "mac"
      ? { file: row.installerMacFile, name: row.installerMacName }
      : os === "win"
        ? { file: row.installerWinFile, name: row.installerWinName }
        : null;
  const file = choice?.file ? await openPrivateFile(choice.file) : null;
  if (!file) {
    const message = isPlugin ? "Pas d'installateur pour ce système." : "Fichier indisponible pour l'instant.";
    return Response.json({ error: "no_installer", message }, { status: 404 });
  }

  return new Response(file.stream, {
    headers: {
      "Content-Type": "application/octet-stream",
      "Content-Length": String(file.size),
      "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(choice!.name ?? choice!.file!)}`,
      "X-Swell-Version": (isPlugin && (os === "mac" || os === "win") ? installerVersion(row, os) : row.version) ?? "",
      "Cache-Control": "private, no-store",
    },
  });
}
