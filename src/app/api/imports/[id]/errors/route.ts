import { NextRequest, NextResponse } from "next/server";
import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

function escapeCsvField(value: string): string {
  const spreadsheetSafe = /^[\t\r\n ]*[=+\-@]/.test(value) ? `'${value}` : value;
  if (spreadsheetSafe.includes(",") || spreadsheetSafe.includes('"') || /[\r\n]/.test(spreadsheetSafe)) {
    return `"${spreadsheetSafe.replace(/"/g, '""')}"`;
  }
  return spreadsheetSafe;
}

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const guard = await requireRole(["ADMIN", "MANAGER", "VIEWER"]);
  if (!guard.ok) return guard.response;

  const { id } = await context.params;

  const job = await prisma.importJob.findUnique({
    where: { id },
    include: { errors: { orderBy: { rowNumber: "asc" } } },
  });

  if (!job) {
    return NextResponse.json({ error: "Import job not found." }, { status: 404 });
  }

  const lines = [
    "row_number,raw_sku,error_reason",
    ...job.errors.map((err) =>
      [
        String(err.rowNumber),
        escapeCsvField(err.rawSku ?? ""),
        escapeCsvField(err.errorReason),
      ].join(",")
    ),
  ];

  const safeFileName = job.fileName.replace(/[^a-zA-Z0-9._-]/g, "_").replace(/\.csv$/i, "");

  return new NextResponse(lines.join("\n"), {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${safeFileName}_errors.csv"`,
    },
  });
}
