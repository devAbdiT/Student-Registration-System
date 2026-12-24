"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import {
  confirmBulkImportAction,
  previewBulkImportAction,
} from "@/actions/imports";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  IMPORT_ENTITY_TYPES,
  IMPORT_REQUIRED_HEADERS,
  buildImportErrorReportCsv,
  type ImportEntityTypeValue,
  type RowValidationError,
} from "@/lib/services/import-export-core";

export function BulkImportManager() {
  const [isPending, startTransition] = useTransition();
  const [entityType, setEntityType] = useState<ImportEntityTypeValue>("STUDENTS");
  const [fileName, setFileName] = useState("");
  const [csvText, setCsvText] = useState("");
  const [jobId, setJobId] = useState<string | null>(null);
  const [summary, setSummary] = useState<{
    totalRows: number;
    validCount: number;
    errorCount: number;
    duplicateRows: number;
  } | null>(null);
  const [errors, setErrors] = useState<RowValidationError[]>([]);

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setFileName(file.name);
    setCsvText(await file.text());
    setJobId(null);
    setSummary(null);
    setErrors([]);
  }

  function handlePreview() {
    if (!csvText) {
      toast.error("Choose a CSV file first.");
      return;
    }
    startTransition(async () => {
      const res = await previewBulkImportAction({
        entityType,
        fileName: fileName || "upload.csv",
        csvText,
      });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      setJobId(res.jobId);
      setSummary({
        totalRows: res.totalRows,
        validCount: res.validCount,
        errorCount: res.errorCount,
        duplicateRows: res.duplicateRows,
      });
      setErrors(res.errors);
      toast.success(`Validated ${res.totalRows} row(s): ${res.validCount} valid, ${res.errorCount} issue(s).`);
    });
  }

  function handleConfirm() {
    if (!jobId) return;
    startTransition(async () => {
      const res = await confirmBulkImportAction({
        jobId,
        entityType,
        fileName: fileName || "upload.csv",
        csvText,
      });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      setErrors(res.errors);
      toast.success(`Imported ${res.importedRows} row(s), skipped ${res.skippedRows}.`);
      setJobId(null);
    });
  }

  function handleDownloadErrors() {
    const csv = buildImportErrorReportCsv(errors);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `import-errors-${entityType.toLowerCase()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>CSV Bulk Import</CardTitle>
        <CardDescription>
          Upload → Validate → Preview row-level errors → Confirm in chunked transactions.
          Re-running the same file will not create duplicates.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1">
            <label htmlFor="import-type" className="text-sm font-medium">
              Record Type
            </label>
            <select
              id="import-type"
              value={entityType}
              onChange={(e) => {
                setEntityType(e.target.value as ImportEntityTypeValue);
                setJobId(null);
                setSummary(null);
                setErrors([]);
              }}
              className="h-9 w-full rounded-md border bg-background px-3 text-sm"
            >
              {IMPORT_ENTITY_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t.replace("_", " ")}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1">
            <label htmlFor="import-file" className="text-sm font-medium">
              CSV File
            </label>
            <input
              id="import-file"
              type="file"
              accept=".csv,text/csv"
              onChange={handleFileChange}
              className="block w-full text-sm"
            />
          </div>
        </div>

        <p className="text-xs text-muted-foreground">
          Required columns for <strong>{entityType}</strong>:{" "}
          <code>{IMPORT_REQUIRED_HEADERS[entityType].join(", ")}</code>
        </p>

        <div className="flex flex-wrap gap-2">
          <Button type="button" onClick={handlePreview} disabled={isPending || !csvText}>
            Validate & Preview
          </Button>
          {jobId && summary && summary.validCount > 0 && (
            <Button type="button" onClick={handleConfirm} disabled={isPending}>
              Confirm Import ({summary.validCount} valid)
            </Button>
          )}
          {errors.length > 0 && (
            <Button type="button" variant="outline" onClick={handleDownloadErrors}>
              Download Error Report CSV ({errors.length})
            </Button>
          )}
        </div>

        {summary && (
          <div className="rounded-lg border bg-muted/40 p-3 text-sm">
            Total: <strong>{summary.totalRows}</strong> · Valid:{" "}
            <strong className="text-success">{summary.validCount}</strong> · Issues:{" "}
            <strong className="text-destructive">{summary.errorCount}</strong> · Duplicates:{" "}
            <strong>{summary.duplicateRows}</strong>
          </div>
        )}

        {errors.length > 0 && (
          <div className="max-h-64 overflow-y-auto rounded-lg border p-3 text-xs">
            <ul className="space-y-1">
              {errors.slice(0, 50).map((err, idx) => (
                <li key={`${err.rowNumber}-${err.field}-${idx}`}>
                  <strong>Row {err.rowNumber}</strong> ({err.field}): {err.message}
                </li>
              ))}
            </ul>
            {errors.length > 50 && (
              <p className="mt-2 text-muted-foreground">
                Showing first 50 of {errors.length} errors. Download the CSV report for all rows.
              </p>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
