import { z } from "zod";

/**
 * Pure, DB-free CSV parsing, row-level validation, deduplication, chunking,
 * and formula-injection-safe CSV export helpers for Phase P4.
 */

export const IMPORT_ENTITY_TYPES = [
  "STUDENTS",
  "INSTRUCTORS",
  "COURSES",
  "OFFERINGS",
  "ENROLLMENTS",
  "HISTORICAL_GRADES",
] as const;

export type ImportEntityTypeValue = (typeof IMPORT_ENTITY_TYPES)[number];

export const IMPORT_REQUIRED_HEADERS: Record<ImportEntityTypeValue, string[]> = {
  STUDENTS: ["name", "email", "institutionalId", "departmentCode", "admissionYear"],
  INSTRUCTORS: ["name", "email", "institutionalId", "departmentCode"],
  COURSES: ["code", "title", "credits", "departmentCode"],
  OFFERINGS: ["courseCode", "semesterName", "section", "capacity"],
  ENROLLMENTS: ["institutionalId", "courseCode", "semesterName", "section"],
  HISTORICAL_GRADES: ["institutionalId", "courseCode", "semesterName", "letterGrade"],
};

export interface RowValidationError {
  rowNumber: number;
  field: string;
  message: string;
}

export interface ParsedImportPreview<T> {
  headers: string[];
  missingHeaders: string[];
  totalRows: number;
  validRows: T[];
  errors: RowValidationError[];
  duplicateRows: number;
}

/**
 * Parses RFC-4180 CSV text (strips UTF-8 BOM, handles quoted fields, escaped quotes, CRLF/LF).
 */
export function parseCsv(input: string): {
  headers: string[];
  rows: Array<{ rowNumber: number; data: Record<string, string> }>;
} {
  const clean = input.replace(/^\uFEFF/, "");
  const matrix: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let inQuotes = false;

  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    const next = clean[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cell += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      row.push(cell.trim());
      cell = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && next === "\n") i++;
      row.push(cell.trim());
      cell = "";
      if (row.some((v) => v.length > 0)) {
        matrix.push(row);
      }
      row = [];
    } else {
      cell += ch;
    }
  }

  if (cell.length > 0 || row.length > 0) {
    row.push(cell.trim());
    if (row.some((v) => v.length > 0)) {
      matrix.push(row);
    }
  }

  if (matrix.length === 0) {
    return { headers: [], rows: [] };
  }

  const headers = matrix[0].map((h) => h.trim());
  const rows = matrix.slice(1).map((values, idx) => {
    const data: Record<string, string> = {};
    for (let c = 0; c < headers.length; c++) {
      data[headers[c]] = values[c] ?? "";
    }
    return { rowNumber: idx + 2, data };
  });

  return { headers, rows };
}

/**
 * Neutralizes spreadsheet formula injection (CSV/Excel cells starting with = + - @ \t \r).
 */
export function sanitizeCsvCell(value: unknown): string {
  const str = String(value ?? "");
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  if (/[",\r\n]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

export function toCsv(headers: string[], rows: Array<Array<unknown>>): string {
  const lines = [headers.map((h) => sanitizeCsvCell(h)).join(",")];
  for (const r of rows) {
    lines.push(r.map((cell) => sanitizeCsvCell(cell)).join(","));
  }
  return `${lines.join("\r\n")}\r\n`;
}

export function buildImportErrorReportCsv(errors: RowValidationError[]): string {
  return toCsv(
    ["rowNumber", "field", "message"],
    errors.map((e) => [e.rowNumber, e.field, e.message])
  );
}

export function chunkRows<T>(rows: T[], chunkSize = 250): T[][] {
  const safeSize = Math.max(1, chunkSize);
  const chunks: T[][] = [];
  for (let i = 0; i < rows.length; i += safeSize) {
    chunks.push(rows.slice(i, i + safeSize));
  }
  return chunks;
}

const studentRowSchema = z.object({
  name: z.string().min(2, "Name must be at least 2 characters."),
  email: z.string().email("Invalid email address.").toLowerCase(),
  institutionalId: z.string().min(3, "Institutional ID is required."),
  departmentCode: z.string().min(2, "Department code is required."),
  admissionYear: z.coerce.number().int().min(1990).max(2100),
  yearLevel: z.coerce.number().int().min(1).max(7).optional().default(1),
  phone: z.string().optional(),
});

const instructorRowSchema = z.object({
  name: z.string().min(2),
  email: z.string().email().toLowerCase(),
  institutionalId: z.string().min(3),
  departmentCode: z.string().min(2),
  academicRank: z.string().optional(),
});

const courseRowSchema = z.object({
  code: z.string().min(2).transform((v) => v.toUpperCase()),
  title: z.string().min(2),
  credits: z.coerce.number().int().min(1).max(12),
  departmentCode: z.string().min(2),
});

const offeringRowSchema = z.object({
  courseCode: z.string().min(2).transform((v) => v.toUpperCase()),
  semesterName: z.string().min(2),
  section: z.string().min(1).max(10).transform((v) => v.toUpperCase()),
  capacity: z.coerce.number().int().min(1).max(2000),
});

const enrollmentRowSchema = z.object({
  institutionalId: z.string().min(3),
  courseCode: z.string().min(2).transform((v) => v.toUpperCase()),
  semesterName: z.string().min(2),
  section: z.string().min(1).max(10).transform((v) => v.toUpperCase()),
});

const historicalGradeRowSchema = z.object({
  institutionalId: z.string().min(3),
  courseCode: z.string().min(2).transform((v) => v.toUpperCase()),
  semesterName: z.string().min(2),
  letterGrade: z.string().min(1).max(4).transform((v) => v.toUpperCase()),
  numericScore: z.union([z.coerce.number().min(0).max(100), z.literal("")]).optional(),
});

function getSchemaAndKey(entityType: ImportEntityTypeValue): {
  schema: z.ZodTypeAny;
  dedupeKey: (row: Record<string, unknown>) => string;
} {
  switch (entityType) {
    case "STUDENTS":
      return {
        schema: studentRowSchema,
        dedupeKey: (r) => String(r.institutionalId).toUpperCase(),
      };
    case "INSTRUCTORS":
      return {
        schema: instructorRowSchema,
        dedupeKey: (r) => String(r.institutionalId).toUpperCase(),
      };
    case "COURSES":
      return {
        schema: courseRowSchema,
        dedupeKey: (r) => String(r.code).toUpperCase(),
      };
    case "OFFERINGS":
      return {
        schema: offeringRowSchema,
        dedupeKey: (r) =>
          `${String(r.courseCode).toUpperCase()}|${String(r.semesterName)}|${String(r.section).toUpperCase()}`,
      };
    case "ENROLLMENTS":
      return {
        schema: enrollmentRowSchema,
        dedupeKey: (r) =>
          `${String(r.institutionalId).toUpperCase()}|${String(r.courseCode).toUpperCase()}|${String(r.semesterName)}|${String(r.section).toUpperCase()}`,
      };
    case "HISTORICAL_GRADES":
      return {
        schema: historicalGradeRowSchema,
        dedupeKey: (r) =>
          `${String(r.institutionalId).toUpperCase()}|${String(r.courseCode).toUpperCase()}|${String(r.semesterName)}`,
      };
  }
}

export function validateImportCsv(
  entityType: ImportEntityTypeValue,
  csvText: string
): ParsedImportPreview<Record<string, unknown>> {
  const { headers, rows } = parseCsv(csvText);
  const required = IMPORT_REQUIRED_HEADERS[entityType];
  const missingHeaders = required.filter((h) => !headers.includes(h));

  if (missingHeaders.length > 0) {
    return {
      headers,
      missingHeaders,
      totalRows: rows.length,
      validRows: [],
      errors: [
        {
          rowNumber: 1,
          field: "headers",
          message: `Missing required column(s): ${missingHeaders.join(", ")}.`,
        },
      ],
      duplicateRows: 0,
    };
  }

  const { schema, dedupeKey } = getSchemaAndKey(entityType);
  const seen = new Set<string>();
  const validRows: Array<Record<string, unknown>> = [];
  const errors: RowValidationError[] = [];
  let duplicateRows = 0;

  for (const row of rows) {
    const parsed = schema.safeParse(row.data);
    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        errors.push({
          rowNumber: row.rowNumber,
          field: issue.path.join(".") || "row",
          message: issue.message,
        });
      }
      continue;
    }

    const record = parsed.data as Record<string, unknown>;
    const key = dedupeKey(record);
    if (seen.has(key)) {
      duplicateRows++;
      errors.push({
        rowNumber: row.rowNumber,
        field: "duplicate",
        message: `Duplicate row key "${key}" in file (skipped).`,
      });
      continue;
    }

    seen.add(key);
    validRows.push(record);
  }

  return {
    headers,
    missingHeaders: [],
    totalRows: rows.length,
    validRows,
    errors,
    duplicateRows,
  };
}

/**
 * Controls whether open self-registration is enabled.
 * Set ALLOW_SELF_SIGNUP=false in production to require invitation/activation links.
 */
export function isSelfSignupEnabled(
  rawValue = process.env.ALLOW_SELF_SIGNUP
): boolean {
  if (!rawValue) return true;
  return rawValue.trim().toLowerCase() !== "false";
}
