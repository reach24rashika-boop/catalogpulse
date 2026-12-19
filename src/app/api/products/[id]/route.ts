import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const updateProductSchema = z.object({
  name: z.string().trim().min(2).max(200).optional(),
  category: z.string().trim().min(2).max(100).optional(),
  price: z.coerce.number().finite().positive().max(9999999.99).optional(),
  stock: z.coerce.number().int().min(0).max(1000000).optional(),
  description: z.string().trim().max(500).nullable().optional(),
  isActive: z.boolean().optional(),
});

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const guard = await requireRole(["ADMIN", "MANAGER"]);
  if (!guard.ok) return guard.response;

  const { id } = await context.params;

  try {
    const body = await request.json();
    const parsed = updateProductSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid update payload." },
        { status: 400 }
      );
    }

    const existing = await prisma.product.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: "Product not found." }, { status: 404 });
    }

    const updated = await prisma.$transaction(async (tx) => {
      const product = await tx.product.update({
        where: { id },
        data: {
          ...(parsed.data.name !== undefined ? { name: parsed.data.name } : {}),
          ...(parsed.data.category !== undefined ? { category: parsed.data.category } : {}),
          ...(parsed.data.price !== undefined ? { price: parsed.data.price.toFixed(2) } : {}),
          ...(parsed.data.stock !== undefined ? { stock: parsed.data.stock } : {}),
          ...(parsed.data.description !== undefined
            ? { description: parsed.data.description || null }
            : {}),
          ...(parsed.data.isActive !== undefined ? { isActive: parsed.data.isActive } : {}),
        },
      });

      await tx.auditLog.create({
        data: {
          action: "PRODUCT_UPDATE",
          entity: "Product",
          entityId: product.id,
          details: `Updated ${product.sku} (${product.name}): price=$${product.price.toFixed(2)}, stock=${product.stock}`,
          userId: guard.user.id,
        },
      });

      return product;
    });

    return NextResponse.json({
      product: {
        ...updated,
        price: updated.price.toFixed(2),
        createdAt: updated.createdAt.toISOString(),
        updatedAt: updated.updatedAt.toISOString(),
      },
    });
  } catch {
    return NextResponse.json({ error: "Failed to update product." }, { status: 500 });
  }
}

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const guard = await requireRole(["ADMIN"]);
  if (!guard.ok) return guard.response;

  const { id } = await context.params;

  try {
    const existing = await prisma.product.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: "Product not found." }, { status: 404 });
    }

    await prisma.$transaction(async (tx) => {
      await tx.product.delete({ where: { id } });
      await tx.auditLog.create({
        data: {
          action: "PRODUCT_DELETE",
          entity: "Product",
          entityId: existing.id,
          details: `Deleted product ${existing.sku} (${existing.name})`,
          userId: guard.user.id,
        },
      });
    });

    return NextResponse.json({ deletedId: id });
  } catch {
    return NextResponse.json({ error: "Failed to delete product." }, { status: 500 });
  }
}
