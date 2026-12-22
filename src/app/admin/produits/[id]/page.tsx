import { notFound } from "next/navigation";
import { Suspense } from "react";
import { eq } from "drizzle-orm";
import { DashboardShell, DashboardSkeleton } from "@/components/dashboard/DashboardShell";
import { ProductDemoForm } from "@/components/admin/ProductDemoForm";
import { ProductForm } from "@/components/shop/ProductForm";
import { db } from "@/db";
import { product } from "@/db/schema";
import { requireAdmin } from "@/lib/session";

export const metadata = { title: "Modifier un produit — Swell" };

export default function EditProductPage({ params, searchParams }: PageProps<"/admin/produits/[id]">) {
  return (
    <Suspense fallback={<DashboardSkeleton />}>
      <EditProductContent params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function EditProductContent({ params, searchParams }: PageProps<"/admin/produits/[id]">) {
  const admin = await requireAdmin();
  const [{ id }, { nouveau }] = await Promise.all([params, searchParams]);
  const [row] = await db.select().from(product).where(eq(product.id, id));
  if (!row) notFound();

  return (
    <DashboardShell user={admin} title={row.name} subtitle="Modifier le produit">
      {nouveau && (
        <p className="mb-6 rounded-xl border border-white/20 bg-white/[0.04] px-4 py-3 text-sm">
          Produit créé. Ajoute maintenant le fichier à livrer (ZIP, installateur…) et, si tu veux, ta vidéo, dans les blocs à droite.
        </p>
      )}
      <ProductForm
        product={{
          id: row.id,
          name: row.name,
          slug: row.slug,
          type: row.type,
          priceCents: row.priceCents,
          salePriceCents: row.salePriceCents,
          saleEndsAt: row.saleEndsAt,
          shortDescription: row.shortDescription,
          description: row.description,
          shortDescriptionEn: row.shortDescriptionEn,
          descriptionEn: row.descriptionEn,
          genres: row.genres,
          platforms: row.platforms,
          formats: row.formats,
          bpm: row.bpm,
          musicalKey: row.musicalKey,
          coverFile: row.coverFile,
          previewFile: row.previewFile,
          galleryFiles: row.galleryFiles,
          videoUrl: row.videoUrl,
          videoFile: row.videoFile,
          downloadFile: row.downloadFile,
          downloadName: row.downloadName,
          downloadSize: row.downloadSize,
          extraUrl: row.extraUrl,
          extraLabel: row.extraLabel,
          published: row.published,
          featured: row.featured,
          trialDays: row.trialDays,
          version: row.version,
          versionNotes: row.versionNotes,
          bundleName: row.bundleName,
          manualFile: row.manualFile,
          manualName: row.manualName,
        }}
      />
      {row.type === "vst" && <ProductDemoForm id={row.id} name={row.name} slug={row.slug} saved={row.demo} />}
    </DashboardShell>
  );
}
