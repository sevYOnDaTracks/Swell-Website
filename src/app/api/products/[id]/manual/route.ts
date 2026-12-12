import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { product } from "@/db/schema";
import { openPrivateFile } from "@/lib/private-storage";

// Mode d'emploi PDF d'un produit en ligne, lisible par tous (fiche produit, Swell Audio Desktop).
export async function GET(_request: Request, ctx: RouteContext<"/api/products/[id]/manual">) {
  const { id } = await ctx.params;
  const [row] = await db
    .select({ manualFile: product.manualFile, manualName: product.manualName, name: product.name })
    .from(product)
    .where(and(eq(product.id, id), eq(product.published, true)));
  const file = row?.manualFile ? await openPrivateFile(row.manualFile) : null;
  if (!row || !file) return new Response("Mode d'emploi introuvable", { status: 404 });
  const name = row.manualName ?? `${row.name} - mode d'emploi.pdf`;
  return new Response(file.stream, {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Length": String(file.size),
      "Content-Disposition": `inline; filename*=UTF-8''${encodeURIComponent(name)}`,
      "Cache-Control": "public, max-age=300",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
