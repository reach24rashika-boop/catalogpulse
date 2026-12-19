"use client";

import { useState } from "react";
import { Download, FileSpreadsheet, Loader2, Upload } from "lucide-react";
import { ModalDialog } from "@/components/ModalDialog";

interface ImportErrorRow {
  id: string;
  rowNumber: number;
  rawSku: string | null;
  errorReason: string;
}

interface ImportSummary {
  id: string;
  fileName: string;
  totalRows: number;
  successRows: number;
  failedRows: number;
  status: "COMPLETED" | "PARTIAL" | "FAILED";
  errors: ImportErrorRow[];
}

interface CsvUploadModalProps {
  open: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

export function CsvUploadModal({ open, onClose, onSuccess }: CsvUploadModalProps) {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [error, setError] = useState("");
  const [summary, setSummary] = useState<ImportSummary | null>(null);

  function handleResetAndClose() {
    setSelectedFile(null);
    setError("");
    setSummary(null);
    onClose();
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!selectedFile) {
      setError("Please select a .csv file to upload.");
      return;
    }

    setError("");
    setSummary(null);
    setIsUploading(true);

    try {
      const formData = new FormData();
      formData.append("file", selectedFile);

      const response = await fetch("/api/imports", {
        method: "POST",
        body: formData,
      });

      const data = (await response.json()) as { error?: string; job?: ImportSummary };
      if (!response.ok || !data.job) {
        setError(data.error ?? "Failed to import CSV file.");
        return;
      }

      setSummary(data.job);
      onSuccess();
    } catch {
      setError("Network error occurred during CSV upload.");
    } finally {
      setIsUploading(false);
    }
  }

  return (
    <ModalDialog
      open={open}
      onClose={handleResetAndClose}
      titleId="csv-upload-title"
      title="Import Product Catalog CSV"
    >
      <div className="space-y-4">
        <div className="rounded-lg bg-slate-50 border border-slate-200 p-3 text-xs text-slate-700 space-y-2">
          <p>
            Required columns: <code className="font-mono bg-white px-1 py-0.5 rounded border border-slate-200">sku, name, category, price, stock</code>
          </p>
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-slate-500">Test samples:</span>
            <a
              href="/api/samples/valid-catalog.csv"
              className="inline-flex items-center gap-1 text-blue-700 hover:underline font-medium"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              valid-catalog.csv
            </a>
            <a
              href="/api/samples/mixed-errors.csv"
              className="inline-flex items-center gap-1 text-blue-700 hover:underline font-medium"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              mixed-errors.csv
            </a>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {error ? (
            <div role="alert" className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
              {error}
            </div>
          ) : null}

          <div>
            <label htmlFor="csv-file-input" className="block text-sm font-medium text-slate-700 mb-1.5">
              Select CSV file (max 5 MB)
            </label>
            <input
              id="csv-file-input"
              name="file"
              type="file"
              accept=".csv,text/csv"
              onChange={(e) => {
                setSelectedFile(e.target.files?.[0] ?? null);
                setError("");
                setSummary(null);
              }}
              className="block w-full text-sm text-slate-700 file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border file:border-slate-300 file:text-xs file:font-medium file:bg-white file:text-slate-700 hover:file:bg-slate-50"
            />
          </div>

          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={handleResetAndClose}
              className="rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-sm font-medium px-3.5 py-2 cursor-pointer"
            >
              Close
            </button>
            <button
              type="submit"
              disabled={isUploading}
              className="inline-flex items-center gap-2 rounded-lg bg-slate-900 hover:bg-slate-800 disabled:opacity-60 text-white text-sm font-medium px-4 py-2 cursor-pointer"
            >
              {isUploading ? (
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              ) : (
                <Upload className="w-4 h-4" aria-hidden="true" />
              )}
              {isUploading ? "Validating & Upserting..." : "Run Ingestion"}
            </button>
          </div>
        </form>

        {summary ? (
          <div role="status" className="border-t border-slate-200 pt-4 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                <FileSpreadsheet className="w-4 h-4 text-slate-600" aria-hidden="true" />
                {summary.fileName}
              </div>
              <span
                className={`text-xs font-semibold px-2 py-0.5 rounded-full ${
                  summary.status === "COMPLETED"
                    ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                    : summary.status === "PARTIAL"
                      ? "bg-amber-50 text-amber-800 border border-amber-200"
                      : "bg-red-50 text-red-700 border border-red-200"
                }`}
              >
                {summary.status}
              </span>
            </div>

            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-2">
                <div className="text-xs text-slate-500">Total Rows</div>
                <div className="text-base font-semibold tabular-nums">{summary.totalRows}</div>
              </div>
              <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-2">
                <div className="text-xs text-emerald-700">Upserted</div>
                <div className="text-base font-semibold text-emerald-800 tabular-nums">{summary.successRows}</div>
              </div>
              <div className="rounded-lg border border-red-200 bg-red-50 p-2">
                <div className="text-xs text-red-700">Failed</div>
                <div className="text-base font-semibold text-red-800 tabular-nums">{summary.failedRows}</div>
              </div>
            </div>

            {summary.failedRows > 0 ? (
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-700">Row-Level Validation Errors</span>
                  <a
                    href={`/api/imports/${summary.id}/errors`}
                    className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:underline"
                  >
                    <Download className="w-3.5 h-3.5" aria-hidden="true" />
                    Download Failed Rows CSV
                  </a>
                </div>
                <div className="max-h-40 overflow-y-auto border border-slate-200 rounded-lg divide-y divide-slate-200 text-xs">
                  {summary.errors.map((err) => (
                    <div key={err.id} className="px-3 py-2 flex items-start justify-between gap-3">
                      <span className="font-mono text-slate-500 shrink-0">Row {err.rowNumber}</span>
                      <span className="text-slate-800 flex-1">
                        {err.rawSku ? <strong className="font-mono mr-1">[{err.rawSku}]</strong> : null}
                        {err.errorReason}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}
          </div>
        ) : null}
      </div>
    </ModalDialog>
  );
}
