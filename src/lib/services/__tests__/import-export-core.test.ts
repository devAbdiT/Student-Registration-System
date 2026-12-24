import { describe, expect, it } from "vitest";
import {
  buildImportErrorReportCsv,
  chunkRows,
  isSelfSignupEnabled,
  parseCsv,
  sanitizeCsvCell,
  toCsv,
  validateImportCsv,
} from "@/lib/services/import-export-core";

describe("parseCsv & CSV export safety", () => {
  it("strips UTF-8 BOM and parses quoted values with commas and escaped quotes", () => {
    const csv = '\uFEFFname,note\r\n"Abebe, Kebede","Said ""hello"""\r\n';
    const parsed = parseCsv(csv);
    expect(parsed.headers).toEqual(["name", "note"]);
    expect(parsed.rows).toEqual([
      {
        rowNumber: 2,
        data: { name: "Abebe, Kebede", note: 'Said "hello"' },
      },
    ]);
  });

  it("neutralizes spreadsheet formula injection on export", () => {
    expect(sanitizeCsvCell("=CMD|' /C calc'!A0")).toBe("'=CMD|' /C calc'!A0");
    expect(sanitizeCsvCell("+SUM(A1:A2)")).toBe("'+SUM(A1:A2)");
    expect(sanitizeCsvCell("@mention")).toBe("'@mention");
    expect(sanitizeCsvCell("CS101")).toBe("CS101");

    const out = toCsv(["code", "note"], [["CS101", "=1+1"]]);
    expect(out).toContain("CS101,'=1+1");
  });
});

describe("validateImportCsv with deliberately broken file", () => {
  it("reports missing required headers cleanly", () => {
    const broken = "name,email\nAbebe,abebe@jit.edu.et\n";
    const preview = validateImportCsv("STUDENTS", broken);
    expect(preview.missingHeaders).toEqual([
      "institutionalId",
      "departmentCode",
      "admissionYear",
    ]);
    expect(preview.validRows).toHaveLength(0);
    expect(preview.errors[0].rowNumber).toBe(1);
  });

  it("flags bad emails, invalid years, and duplicate institutional IDs with row numbers", () => {
    const csv = [
      "name,email,institutionalId,departmentCode,admissionYear",
      "Abebe,abebe@jit.edu.et,JIT/STD/2025/001,CS,2025",
      "Bad Email,not-an-email,JIT/STD/2025/002,CS,2025",
      "Bad Year,good@jit.edu.et,JIT/STD/2025/003,CS,1800",
      "Duplicate ID,dup@jit.edu.et,JIT/STD/2025/001,CS,2025",
    ].join("\n");

    const preview = validateImportCsv("STUDENTS", csv);
    expect(preview.totalRows).toBe(4);
    expect(preview.validRows).toHaveLength(1);
    expect(preview.duplicateRows).toBe(1);
    expect(preview.errors.some((e) => e.rowNumber === 3 && e.field === "email")).toBe(true);
    expect(preview.errors.some((e) => e.rowNumber === 4 && e.field === "admissionYear")).toBe(true);
    expect(preview.errors.some((e) => e.rowNumber === 5 && e.field === "duplicate")).toBe(true);

    const errorCsv = buildImportErrorReportCsv(preview.errors);
    expect(errorCsv).toContain("rowNumber,field,message");
  });
});

describe("5,000-row import validation & chunking performance", () => {
  it("parses, validates, deduplicates, and chunks 5,000 student rows quickly", () => {
    const lines = ["name,email,institutionalId,departmentCode,admissionYear"];
    for (let i = 1; i <= 5000; i++) {
      lines.push(
        `Student ${i},student${i}@jit.edu.et,JIT/STD/2026/${String(i).padStart(4, "0")},CS,2026`
      );
    }
    const bigCsv = lines.join("\n");

    const t0 = performance.now();
    const preview = validateImportCsv("STUDENTS", bigCsv);
    const chunks = chunkRows(preview.validRows, 250);
    const elapsedMs = performance.now() - t0;

    expect(preview.totalRows).toBe(5000);
    expect(preview.validRows).toHaveLength(5000);
    expect(preview.errors).toHaveLength(0);
    expect(chunks).toHaveLength(20);
    expect(elapsedMs).toBeLessThan(10_000);
  });
});

describe("self sign-up toggle", () => {
  it("defaults to enabled and disables cleanly when ALLOW_SELF_SIGNUP=false", () => {
    expect(isSelfSignupEnabled(undefined)).toBe(true);
    expect(isSelfSignupEnabled("true")).toBe(true);
    expect(isSelfSignupEnabled("false")).toBe(false);
    expect(isSelfSignupEnabled("FALSE")).toBe(false);
  });
});
