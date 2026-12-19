import { readFile } from "fs/promises";
import path from "path";
import { NextRequest, NextResponse } from "next/server";
import { requireRole } from "@/lib/auth";

const ALLOWED_SAMPLES: Record<string, string> = {
  "valid-catalog.csv": "valid-catalog.csv",
  "mixed-errors.csv": "mixed-errors.csv",
};

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ name: string }> }
) {
  const guard = await requireRole(["ADMIN", "MANAGER", "VIEWER"]);
  if (!guard.ok) return guard.response;

  const { name } = await context.params;
  const fileName = ALLOWED_SAMPLES[name];
  if (!fileName) {
    return NextResponse.json({ error: "Sample file not found." }, { status: 404 });
  }

  const filePath = path.join(process.cwd(), "sample-data", fileName);
  const content = await readFile(filePath, "utf-8");

  return new NextResponse(content, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${fileName}"`,
    },
  });
}
