import { z } from "zod";

export const REQUIRED_CSV_HEADERS = ["sku", "name", "category", "price", "stock"] as const;

export const csvProductRowSchema = z.object({
  sku: z
    .string()
    .trim()
    .min(2, "SKU must be at least 2 characters")
    .max(64, "SKU must be 64 characters or fewer")
    .regex(/^[A-Za-z0-9_-]+$/, "SKU may only contain letters, numbers, hyphens, or underscores"),
  name: z.string().trim().min(2, "Product name is required").max(200, "Product name is too long"),
  category: z.string().trim().min(2, "Category is required").max(100, "Category is too long"),
  price: z.coerce
    .number({ invalid_type_error: "Price must be a valid number" })
    .finite("Price must be finite")
    .positive("Price must be greater than 0")
    .max(9999999.99, "Price exceeds maximum supported value"),
  stock: z.coerce
    .number({ invalid_type_error: "Stock must be a valid integer" })
    .int("Stock must be a whole integer")
    .min(0, "Stock cannot be negative")
    .max(1000000, "Stock exceeds maximum supported value"),
});

export type ValidatedCatalogRow = z.infer<typeof csvProductRowSchema>;

export interface CsvRowFailure {
  rowNumber: number;
  rawSku: string | null;
  errorReason: string;
}

export interface ParsedCatalogCsv {
  validRows: ValidatedCatalogRow[];
  errors: CsvRowFailure[];
  totalRows: number;
}

/** Parses CSV records, preserving quoted commas, quotes, and embedded newlines. */
export function parseCsvRecords(text: string): string[][] {
  const records: string[][] = [];
  let fields: string[] = [];
  let field = "";
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    if (char === '"') {
      if (inQuotes && text[i + 1] === '"') {
        field += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (char === "," && !inQuotes) {
      fields.push(field.trim());
      field = "";
    } else if (char === "\n" && !inQuotes) {
      fields.push(field.trim());
      if (fields.some((value) => value.length > 0)) records.push(fields);
      fields = [];
      field = "";
    } else {
      field += char;
    }
  }

  if (inQuotes) throw new Error("CSV contains an unterminated quoted field.");
  fields.push(field.trim());
  if (fields.some((value) => value.length > 0)) records.push(fields);
  return records;
}

/** Backward-compatible helper for parsing a single CSV record. */
export function parseCsvLine(line: string): string[] {
  return parseCsvRecords(line)[0] ?? [""];
}

/**
 * Parses and validates catalog CSV content into valid rows and row-level errors.
 * Throws only on structural header failures so row errors produce partial-import reports.
 */
export function parseAndValidateCatalogCsv(csvText: string): ParsedCatalogCsv {
  const normalizedText = csvText.replace(/^\uFEFF/, "").replace(/\r\n/g, "\n").replace(/\r/g, "\n");
  const records = parseCsvRecords(normalizedText);

  if (records.length < 2) {
    throw new Error("CSV must include a header row and at least one product data row.");
  }

  const headers = records[0].map((h) => h.toLowerCase());
  const missingHeaders = REQUIRED_CSV_HEADERS.filter((req) => !headers.includes(req));
  if (missingHeaders.length > 0) {
    throw new Error(`Missing required CSV column(s): ${missingHeaders.join(", ")}`);
  }

  const headerIndex = new Map<string, number>();
  headers.forEach((h, idx) => headerIndex.set(h, idx));

  const validRows: ValidatedCatalogRow[] = [];
  const errors: CsvRowFailure[] = [];
  const seenSkus = new Set<string>();

  for (let i = 1; i < records.length; i++) {
    const rowNumber = i + 1;
    const cols = records[i];

    const rawRecord = {
      sku: cols[headerIndex.get("sku")!] ?? "",
      name: cols[headerIndex.get("name")!] ?? "",
      category: cols[headerIndex.get("category")!] ?? "",
      price: cols[headerIndex.get("price")!] ?? "",
      stock: cols[headerIndex.get("stock")!] ?? "",
    };

    const rawSku = rawRecord.sku ? rawRecord.sku : null;
    const parsed = csvProductRowSchema.safeParse(rawRecord);

    if (!parsed.success) {
      const reason = parsed.error.issues.map((issue) => `${issue.path.join(".")}: ${issue.message}`).join("; ");
      errors.push({ rowNumber, rawSku, errorReason: reason });
      continue;
    }

    const normalizedSku = parsed.data.sku.toUpperCase();
    if (seenSkus.has(normalizedSku)) {
      errors.push({
        rowNumber,
        rawSku: parsed.data.sku,
        errorReason: `Duplicate SKU '${parsed.data.sku}' found within the same CSV file`,
      });
      continue;
    }

    seenSkus.add(normalizedSku);
    validRows.push({
      ...parsed.data,
      sku: normalizedSku,
    });
  }

  return {
    validRows,
    errors,
    totalRows: records.length - 1,
  };
}

/**
 * Splits an array into fixed-size chunks for bounded database transaction batches.
 */
export function chunkArray<T>(items: T[], chunkSize: number): T[][] {
  const chunks: T[][] = [];
  for (let i = 0; i < items.length; i += chunkSize) {
    chunks.push(items.slice(i, i + chunkSize));
  }
  return chunks;
}
