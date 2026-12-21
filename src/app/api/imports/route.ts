import { NextRequest, NextResponse } from "next/server";
import { ImportStatus } from "@prisma/client";
import { requireRole } from "@/lib/auth";
import { chunkArray, parseAndValidateCatalogCsv } from "@/lib/csv-pipeline";
import { prisma } from "@/lib/prisma";

const MAX_CSV_BYTES = 5 * 1024 * 1024;
const BATCH_SIZE = 100;

export async function GET() {
  const guard = await requireRole(["ADMIN", "MANAGER", "VIEWER"]);
  if (!guard.ok) return guard.response;

  const jobs = await prisma.importJob.findMany({
    orderBy: { createdAt: "desc" },
    take: 30,
    include: {
      uploadedBy: { select: { name: true, email: true, role: true } },
      errors: {
        orderBy: { rowNumber: "asc" },
        take: 25,
      },
    },
  });

  return NextResponse.json({
    jobs: jobs.map((job) => ({
      id: job.id,
      fileName: job.fileName,
      totalRows: job.totalRows,
      successRows: job.successRows,
      failedRows: job.failedRows,
      status: job.status,
      uploadedBy: job.uploadedBy,
      errors: job.errors,
      createdAt: job.createdAt.toISOString(),
    })),
  });
}

export async function POST(request: NextRequest) {
  const guard = await requireRole(["ADMIN", "MANAGER"]);
  if (!guard.ok) return guard.response;

  try {
    const formData = await request.formData();
    const file = formData.get("file");

    if (!(file instanceof File)) {
      return NextResponse.json({ error: "Please upload a valid .csv file." }, { status: 400 });
    }

    if (!file.name.toLowerCase().endsWith(".csv")) {
      return NextResponse.json({ error: "Only .csv files are supported." }, { status: 400 });
    }

    if (file.size === 0 || file.size > MAX_CSV_BYTES) {
      return NextResponse.json(
        { error: "CSV file must be non-empty and under 5 MB." },
        { status: 400 }
      );
    }

    const csvText = await file.text();
    let parsed;
    try {
      parsed = parseAndValidateCatalogCsv(csvText);
    } catch (err) {
      return NextResponse.json(
        { error: err instanceof Error ? err.message : "Invalid CSV structure." },
        { status: 400 }
      );
    }

    const successRows = parsed.validRows.length;
    const failedRows = parsed.errors.length;
    const status: ImportStatus =
      failedRows === 0
        ? ImportStatus.COMPLETED
        : successRows > 0
          ? ImportStatus.PARTIAL
          : ImportStatus.FAILED;

    // Product changes, import history, row errors, and audit log commit or roll back together.
    const job = await prisma.$transaction(async (tx) => {
      for (const batch of chunkArray(parsed.validRows, BATCH_SIZE)) {
        await Promise.all(
          batch.map((row) =>
            tx.product.upsert({
              where: { sku: row.sku },
              update: {
                name: row.name,
                category: row.category,
                price: row.price.toFixed(2),
                stock: row.stock,
                isActive: true,
              },
              create: {
                sku: row.sku,
                name: row.name,
                category: row.category,
                price: row.price.toFixed(2),
                stock: row.stock,
              },
            })
          )
        );
      }

      const createdJob = await tx.importJob.create({
        data: {
          fileName: file.name,
          totalRows: parsed.totalRows,
          successRows,
          failedRows,
          status,
          userId: guard.user.id,
          errors:
            failedRows > 0
              ? {
                  create: parsed.errors.map((err) => ({
                    rowNumber: err.rowNumber,
                    rawSku: err.rawSku,
                    errorReason: err.errorReason,
                  })),
                }
              : undefined,
        },
        include: {
          uploadedBy: { select: { name: true, email: true, role: true } },
          errors: { orderBy: { rowNumber: "asc" } },
        },
      });

      await tx.auditLog.create({
        data: {
          action: "CSV_IMPORT",
          entity: "ImportJob",
          entityId: createdJob.id,
          details: `Imported ${file.name}: ${successRows}/${parsed.totalRows} succeeded, ${failedRows} failed (${status})`,
          userId: guard.user.id,
        },
      });

      return createdJob;
    }, { maxWait: 10_000, timeout: 60_000 });

    return NextResponse.json(
      {
        job: {
          ...job,
          createdAt: job.createdAt.toISOString(),
        },
      },
      { status: 201 }
    );
  } catch {
    return NextResponse.json({ error: "Failed to process CSV import." }, { status: 500 });
  }
}
