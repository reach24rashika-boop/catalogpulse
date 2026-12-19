import { NextRequest, NextResponse } from "next/server";
import { enrichProductMetadata } from "@/lib/ai-enricher";
import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function POST(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const guard = await requireRole(["ADMIN", "MANAGER"]);
  if (!guard.ok) return guard.response;

  const { id } = await context.params;

  try {
    const product = await prisma.product.findUnique({ where: { id } });
    if (!product) {
      return NextResponse.json({ error: "Product not found." }, { status: 404 });
    }

    const enrichment = await enrichProductMetadata({
      sku: product.sku,
      name: product.name,
      category: product.category,
      price: product.price.toFixed(2),
    });

    const updated = await prisma.$transaction(async (tx) => {
      const saved = await tx.product.update({
        where: { id },
        data: {
          description: enrichment.description,
          tags: enrichment.tags,
        },
      });

      await tx.auditLog.create({
        data: {
          action: "AI_ENRICH",
          entity: "Product",
          entityId: saved.id,
          details: `Enriched ${saved.sku} metadata via ${enrichment.source} (${enrichment.tags.length} tags)`,
          userId: guard.user.id,
        },
      });

      return saved;
    });

    return NextResponse.json({
      source: enrichment.source,
      product: {
        ...updated,
        price: updated.price.toFixed(2),
        createdAt: updated.createdAt.toISOString(),
        updatedAt: updated.updatedAt.toISOString(),
      },
    });
  } catch {
    return NextResponse.json({ error: "Failed to enrich product metadata." }, { status: 500 });
  }
}
