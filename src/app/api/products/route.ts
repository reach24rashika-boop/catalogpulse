import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const createProductSchema = z.object({
  sku: z
    .string()
    .trim()
    .min(2)
    .max(64)
    .regex(/^[A-Za-z0-9_-]+$/, "SKU may only contain letters, numbers, hyphens, or underscores"),
  name: z.string().trim().min(2).max(200),
  category: z.string().trim().min(2).max(100),
  price: z.coerce.number().finite().positive().max(9999999.99),
  stock: z.coerce.number().int().min(0).max(1000000),
  description: z.string().trim().max(500).optional(),
});

export async function GET(request: NextRequest) {
  const guard = await requireRole(["ADMIN", "MANAGER", "VIEWER"]);
  if (!guard.ok) return guard.response;

  const { searchParams } = request.nextUrl;
  const q = searchParams.get("q")?.trim() ?? "";
  const category = searchParams.get("category")?.trim() ?? "";
  const sortBy = searchParams.get("sortBy") ?? "updatedAt";
  const sortDir = searchParams.get("sortDir") === "asc" ? "asc" : "desc";
  const page = Math.max(1, Number.parseInt(searchParams.get("page") ?? "1", 10) || 1);
  const limit = Math.min(50, Math.max(1, Number.parseInt(searchParams.get("limit") ?? "10", 10) || 10));

  const where: Prisma.ProductWhereInput = {
    ...(category && category !== "ALL" ? { category } : {}),
    ...(q
      ? {
          OR: [
            { sku: { contains: q, mode: "insensitive" } },
            { name: { contains: q, mode: "insensitive" } },
            { category: { contains: q, mode: "insensitive" } },
          ],
        }
      : {}),
  };

  const allowedOrderBy: Record<string, Prisma.ProductOrderByWithRelationInput> = {
    sku: { sku: sortDir },
    name: { name: sortDir },
    category: { category: sortDir },
    price: { price: sortDir },
    stock: { stock: sortDir },
    updatedAt: { updatedAt: sortDir },
  };
  const orderBy = allowedOrderBy[sortBy] ?? { updatedAt: "desc" };

  const [items, totalFiltered, totalCatalog, lowStockCount, categoryRows, importCount, lastImport] =
    await Promise.all([
      prisma.product.findMany({
        where,
        orderBy,
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.product.count({ where }),
      prisma.product.count(),
      prisma.product.count({ where: { stock: { lt: 15 } } }),
      prisma.product.findMany({
        select: { category: true },
        distinct: ["category"],
        orderBy: { category: "asc" },
      }),
      prisma.importJob.count(),
      prisma.importJob.findFirst({
        orderBy: { createdAt: "desc" },
        select: { status: true, fileName: true, createdAt: true },
      }),
    ]);

  return NextResponse.json({
    products: items.map((item) => ({
      ...item,
      price: item.price.toFixed(2),
      createdAt: item.createdAt.toISOString(),
      updatedAt: item.updatedAt.toISOString(),
    })),
    pagination: {
      page,
      limit,
      total: totalFiltered,
      totalPages: Math.max(1, Math.ceil(totalFiltered / limit)),
    },
    categories: categoryRows.map((c) => c.category),
    stats: {
      totalCatalog,
      lowStockCount,
      importCount,
      lastImportStatus: lastImport?.status ?? null,
    },
  });
}

export async function POST(request: NextRequest) {
  const guard = await requireRole(["ADMIN", "MANAGER"]);
  if (!guard.ok) return guard.response;

  try {
    const body = await request.json();
    const parsed = createProductSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid product input." },
        { status: 400 }
      );
    }

    const normalizedSku = parsed.data.sku.toUpperCase();
    const existing = await prisma.product.findUnique({ where: { sku: normalizedSku } });
    if (existing) {
      return NextResponse.json(
        { error: `A product with SKU ${normalizedSku} already exists.` },
        { status: 409 }
      );
    }

    const created = await prisma.$transaction(async (tx) => {
      const product = await tx.product.create({
        data: {
          sku: normalizedSku,
          name: parsed.data.name,
          category: parsed.data.category,
          price: parsed.data.price.toFixed(2),
          stock: parsed.data.stock,
          description: parsed.data.description || null,
        },
      });

      await tx.auditLog.create({
        data: {
          action: "PRODUCT_CREATE",
          entity: "Product",
          entityId: product.id,
          details: `Created product ${product.sku} (${product.name}) at $${product.price.toFixed(2)}`,
          userId: guard.user.id,
        },
      });

      return product;
    });

    return NextResponse.json(
      {
        product: {
          ...created,
          price: created.price.toFixed(2),
          createdAt: created.createdAt.toISOString(),
          updatedAt: created.updatedAt.toISOString(),
        },
      },
      { status: 201 }
    );
  } catch {
    return NextResponse.json({ error: "Failed to create product." }, { status: 500 });
  }
}
