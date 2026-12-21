import { describe, expect, it } from "vitest";
import { chunkArray, parseAndValidateCatalogCsv, parseCsvLine, parseCsvRecords } from "@/lib/csv-pipeline";

describe("parseCsvLine", () => {
  it("keeps embedded newlines inside quoted fields and rejects unterminated quotes", () => {
    expect(parseCsvRecords('sku,name,category,price,stock\nA-1,"Long\nName",Tools,5,2')).toEqual([
      ["sku", "name", "category", "price", "stock"],
      ["A-1", "Long\nName", "Tools", "5", "2"],
    ]);
    expect(() => parseCsvRecords('A-1,"unterminated')).toThrow(/unterminated quoted field/);
  });

  it("handles quoted values containing commas and escaped quotes", () => {
    const line = 'IND-1003,"Heavy-Duty Cable Tie, ""500ct""",Electrical,18.90,340';
    expect(parseCsvLine(line)).toEqual([
      "IND-1003",
      'Heavy-Duty Cable Tie, "500ct"',
      "Electrical",
      "18.90",
      "340",
    ]);
  });
});

describe("parseAndValidateCatalogCsv", () => {
  it("parses valid rows and normalizes SKU casing", () => {
    const csv = [
      "sku,name,category,price,stock",
      "ind-101,Pressure Gauge,Instrumentation,48.50,12",
      "IND-102,Ball Valve,Valves & Fittings,34.75,0",
    ].join("\n");

    const result = parseAndValidateCatalogCsv(csv);
    expect(result.totalRows).toBe(2);
    expect(result.errors).toHaveLength(0);
    expect(result.validRows[0]).toEqual({
      sku: "IND-101".toUpperCase(),
      name: "Pressure Gauge",
      category: "Instrumentation",
      price: 48.5,
      stock: 12,
    });
  });

  it("captures row-level validation errors and in-file duplicate SKUs without aborting valid rows", () => {
    const csv = [
      "sku,name,category,price,stock",
      "IND-2001,Ethernet Media Converter,Networking,84.50,40",
      "IND-2002,Negative Price Sensor,Automation,-15.00,20",
      "IND-2001,Duplicate Converter,Networking,89.00,10",
      "IND-2004,Decimal Stock Valve,Valves,55.00,12.5",
      ",Missing SKU Item,Safety,21.00,5",
    ].join("\n");

    const result = parseAndValidateCatalogCsv(csv);
    expect(result.totalRows).toBe(5);
    expect(result.validRows).toHaveLength(1);
    expect(result.validRows[0].sku).toBe("IND-2001");
    expect(result.errors).toHaveLength(4);
    expect(result.errors.map((e) => e.rowNumber)).toEqual([3, 4, 5, 6]);
    expect(result.errors[1].errorReason).toContain("Duplicate SKU");
  });

  it("throws when required CSV columns are missing", () => {
    const csv = "sku,name,price\nIND-1,Gauge,20";
    expect(() => parseAndValidateCatalogCsv(csv)).toThrow(/Missing required CSV column/);
  });
});

describe("chunkArray", () => {
  it("splits items into fixed-size batches", () => {
    expect(chunkArray([1, 2, 3, 4, 5], 2)).toEqual([[1, 2], [3, 4], [5]]);
  });
});
