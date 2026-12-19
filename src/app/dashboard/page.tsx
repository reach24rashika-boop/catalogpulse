import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { DashboardClient } from "@/components/DashboardClient";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const metadata: Metadata = {
  title: "Catalog Workspace",
};

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const user = await getSession();
  if (!user) {
    redirect("/login");
  }

  const [items, totalCount, lowStockCount, categoryRows, importCount, lastImport] =
    await Promise.all([
      prisma.product.findMany({
        orderBy: { updatedAt: "desc" },
        take: 10,
      }),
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
        select: { status: true },
      }),
    ]);

  return (
    <DashboardClient
      user={user}
      initialProducts={items.map((item) => ({
        ...item,
        price: item.price.toFixed(2),
        createdAt: item.createdAt.toISOString(),
        updatedAt: item.updatedAt.toISOString(),
      }))}
      initialCategories={categoryRows.map((c) => c.category)}
      initialStats={{
        totalCatalog: totalCount,
        lowStockCount,
        importCount,
        lastImportStatus: lastImport?.status ?? null,
      }}
      initialTotalPages={Math.max(1, Math.ceil(totalCount / 10))}
      initialTotalCount={totalCount}
    />
  );
}
