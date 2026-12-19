"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Download,
  FileText,
  History,
  LogOut,
  Package,
  Pencil,
  Plus,
  Search,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
} from "lucide-react";
import { CsvUploadModal } from "@/components/CsvUploadModal";
import { ModalDialog } from "@/components/ModalDialog";
import { ProductFormModal } from "@/components/ProductFormModal";
import type { AuditLogDTO, ImportJobDTO, ProductDTO, SessionUser } from "@/types/catalog";

interface DashboardStats {
  totalCatalog: number;
  lowStockCount: number;
  importCount: number;
  lastImportStatus: string | null;
}

interface DashboardClientProps {
  user: SessionUser;
  initialProducts: ProductDTO[];
  initialCategories: string[];
  initialStats: DashboardStats;
  initialTotalPages: number;
  initialTotalCount: number;
}

type ActiveTab = "catalog" | "imports" | "audit";

export function DashboardClient({
  user,
  initialProducts,
  initialCategories,
  initialStats,
  initialTotalPages,
  initialTotalCount,
}: DashboardClientProps) {
  const router = useRouter();
  const canEdit = user.role === "ADMIN" || user.role === "MANAGER";
  const canDelete = user.role === "ADMIN";

  const [activeTab, setActiveTab] = useState<ActiveTab>("catalog");
  const [products, setProducts] = useState<ProductDTO[]>(initialProducts);
  const [categories, setCategories] = useState<string[]>(initialCategories);
  const [stats, setStats] = useState<DashboardStats>(initialStats);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(initialTotalPages);
  const [totalFiltered, setTotalFiltered] = useState(initialTotalCount);

  const [searchInput, setSearchInput] = useState("");
  const [appliedQuery, setAppliedQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("ALL");
  const [sortBy, setSortBy] = useState("updatedAt");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");

  const [importJobs, setImportJobs] = useState<ImportJobDTO[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogDTO[]>([]);
  const [isLoadingTable, setIsLoadingTable] = useState(false);
  const [enrichingId, setEnrichingId] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const [csvModalOpen, setCsvModalOpen] = useState(false);
  const [productModalOpen, setProductModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<ProductDTO | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ProductDTO | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const loadProducts = useCallback(async () => {
    setIsLoadingTable(true);
    try {
      const params = new URLSearchParams({
        q: appliedQuery,
        category: categoryFilter,
        sortBy,
        sortDir,
        page: String(page),
        limit: "10",
      });
      const res = await fetch(`/api/products?${params.toString()}`);
      if (!res.ok) return;
      const data = (await res.json()) as {
        products: ProductDTO[];
        categories: string[];
        stats: DashboardStats;
        pagination: { totalPages: number; total: number };
      };
      setProducts(data.products);
      setCategories(data.categories);
      setStats(data.stats);
      setTotalPages(data.pagination.totalPages);
      setTotalFiltered(data.pagination.total);
    } finally {
      setIsLoadingTable(false);
    }
  }, [appliedQuery, categoryFilter, sortBy, sortDir, page]);

  const loadImports = useCallback(async () => {
    const res = await fetch("/api/imports");
    if (!res.ok) return;
    const data = (await res.json()) as { jobs: ImportJobDTO[] };
    setImportJobs(data.jobs);
  }, []);

  const loadAuditLogs = useCallback(async () => {
    const res = await fetch("/api/audit-logs");
    if (!res.ok) return;
    const data = (await res.json()) as { logs: AuditLogDTO[] };
    setAuditLogs(data.logs);
  }, []);

  useEffect(() => {
    if (activeTab === "catalog") {
      void loadProducts();
    } else if (activeTab === "imports") {
      void loadImports();
    } else {
      void loadAuditLogs();
    }
  }, [activeTab, loadProducts, loadImports, loadAuditLogs]);

  async function handleSignOut() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  async function handleEnrich(product: ProductDTO) {
    setEnrichingId(product.id);
    setStatusMessage(null);
    try {
      const res = await fetch(`/api/products/${product.id}/enrich`, { method: "POST" });
      const data = (await res.json()) as { error?: string; source?: string };
      if (!res.ok) {
        setStatusMessage({ type: "err", text: data.error ?? "Enrichment failed." });
        return;
      }
      setStatusMessage({
        type: "ok",
        text: `Generated description & tags for ${product.sku} (source: ${data.source}).`,
      });
      await loadProducts();
    } finally {
      setEnrichingId(null);
    }
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    setIsDeleting(true);
    setStatusMessage(null);
    try {
      const res = await fetch(`/api/products/${deleteTarget.id}`, { method: "DELETE" });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setStatusMessage({ type: "err", text: data.error ?? "Unable to delete product." });
        return;
      }
      setStatusMessage({
        type: "ok",
        text: `Deleted product ${deleteTarget.sku} (${deleteTarget.name}).`,
      });
      setDeleteTarget(null);
      await loadProducts();
    } finally {
      setIsDeleting(false);
    }
  }

  function handleSearchSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setPage(1);
    setAppliedQuery(searchInput.trim());
  }

  function handleSort(column: string) {
    if (sortBy === column) {
      setSortDir((prev) => (prev === "asc" ? "desc" : "asc"));
    } else {
      setSortBy(column);
      setSortDir("asc");
    }
    setPage(1);
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="bg-white border-b border-slate-200 no-print">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-slate-900 text-white flex items-center justify-center">
              <Package className="w-4 h-4" aria-hidden="true" />
            </div>
            <div>
              <div className="text-sm font-semibold text-slate-900 leading-tight">CatalogPulse</div>
              <div className="text-xs text-slate-500">B2B Catalog &amp; Ingestion Workspace</div>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="hidden sm:flex items-center gap-2 text-xs text-slate-700 bg-slate-100 border border-slate-200 rounded-lg px-2.5 py-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-slate-600" aria-hidden="true" />
              <span className="font-medium">{user.name}</span>
              <span className="px-1.5 py-0.5 rounded bg-white border border-slate-200 font-semibold text-slate-800">
                {user.role}
              </span>
            </div>
            <button
              type="button"
              onClick={handleSignOut}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium px-3 py-1.5 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
              Sign out
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-6">
        <div className="hidden print-only border-b border-slate-300 pb-3 mb-4">
          <h2 className="text-lg font-bold text-slate-900">CatalogPulse — Inventory Summary Report</h2>
          <p className="text-xs text-slate-600">
            Generated by {user.name} ({user.role}) &bull; Category Filter: {categoryFilter}
          </p>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 no-print">
          <div>
            <h1 className="text-xl font-semibold text-slate-900">Catalog Operations</h1>
            <p className="text-sm text-slate-600">
              Manage B2B SKUs, validate bulk vendor CSV feeds, and track role-based changes.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium px-3 py-2 cursor-pointer"
            >
              <FileText className="w-3.5 h-3.5" aria-hidden="true" />
              Export PDF Report
            </button>
            {canEdit ? (
              <>
                <button
                  type="button"
                  onClick={() => setCsvModalOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-xs font-medium px-3 py-2 cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                  Import CSV
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setEditingProduct(null);
                    setProductModalOpen(true);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium px-3.5 py-2 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  Add Product
                </button>
              </>
            ) : (
              <span className="text-xs text-slate-500 bg-slate-100 border border-slate-200 rounded-lg px-3 py-2">
                Read-only access (Viewer)
              </span>
            )}
          </div>
        </div>

        <section aria-label="Catalog metrics" className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <div className="text-xs font-medium text-slate-500">Total Catalog SKUs</div>
            <div className="text-2xl font-semibold text-slate-900 mt-1 tabular-nums">
              {stats.totalCatalog}
            </div>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <div className="text-xs font-medium text-slate-500">Low Stock (&lt; 15 units)</div>
            <div className="text-2xl font-semibold text-amber-700 mt-1 tabular-nums">
              {stats.lowStockCount}
            </div>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <div className="text-xs font-medium text-slate-500">CSV Import Jobs</div>
            <div className="text-2xl font-semibold text-slate-900 mt-1 tabular-nums">
              {stats.importCount}
            </div>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <div className="text-xs font-medium text-slate-500">Last Import Status</div>
            <div className="text-lg font-semibold text-slate-900 mt-1.5">
              {stats.lastImportStatus ?? "No imports yet"}
            </div>
          </div>
        </section>

        {statusMessage ? (
          <div
            role={statusMessage.type === "err" ? "alert" : "status"}
            className={`text-sm rounded-lg px-4 py-2.5 border flex items-center justify-between no-print ${
              statusMessage.type === "ok"
                ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                : "bg-red-50 border-red-200 text-red-800"
            }`}
          >
            <span>{statusMessage.text}</span>
            <button
              type="button"
              onClick={() => setStatusMessage(null)}
              className="text-xs font-medium underline cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        ) : null}

        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div
            role="tablist"
            aria-label="Workspace sections"
            className="flex border-b border-slate-200 px-4 gap-6 overflow-x-auto no-print"
          >
            <button
              type="button"
              role="tab"
              id="tab-catalog"
              aria-selected={activeTab === "catalog"}
              onClick={() => setActiveTab("catalog")}
              className={`py-3 text-sm font-medium border-b-2 transition-colors whitespace-nowrap cursor-pointer ${
                activeTab === "catalog"
                  ? "border-slate-900 text-slate-900"
                  : "border-transparent text-slate-500 hover:text-slate-700"
              }`}
            >
              Product Catalog
            </button>
            <button
              type="button"
              role="tab"
              id="tab-imports"
              aria-selected={activeTab === "imports"}
              onClick={() => setActiveTab("imports")}
              className={`py-3 text-sm font-medium border-b-2 transition-colors whitespace-nowrap cursor-pointer ${
                activeTab === "imports"
                  ? "border-slate-900 text-slate-900"
                  : "border-transparent text-slate-500 hover:text-slate-700"
              }`}
            >
              Import History
            </button>
            <button
              type="button"
              role="tab"
              id="tab-audit"
              aria-selected={activeTab === "audit"}
              onClick={() => setActiveTab("audit")}
              className={`py-3 text-sm font-medium border-b-2 transition-colors whitespace-nowrap cursor-pointer ${
                activeTab === "audit"
                  ? "border-slate-900 text-slate-900"
                  : "border-transparent text-slate-500 hover:text-slate-700"
              }`}
            >
              Audit Logs
            </button>
          </div>

          {activeTab === "catalog" ? (
            <div role="tabpanel" aria-labelledby="tab-catalog">
              <div className="p-4 border-b border-slate-200 flex flex-col sm:flex-row gap-3 sm:items-center sm:justify-between no-print">
                <search>
                  <form onSubmit={handleSearchSubmit} className="flex flex-wrap items-center gap-2">
                    <label htmlFor="catalog-search" className="sr-only">
                      Search products by SKU, name, or category
                    </label>
                    <div className="relative">
                      <Search
                        className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2"
                        aria-hidden="true"
                      />
                      <input
                        id="catalog-search"
                        name="q"
                        type="search"
                        value={searchInput}
                        onChange={(e) => setSearchInput(e.target.value)}
                        placeholder="Search SKU or product name..."
                        className="pl-9 pr-3 py-1.5 w-64 rounded-lg border border-slate-300 text-sm"
                      />
                    </div>
                    <button
                      type="submit"
                      className="rounded-lg border border-slate-300 bg-slate-50 hover:bg-slate-100 text-slate-700 text-xs font-medium px-3 py-2 cursor-pointer"
                    >
                      Search
                    </button>
                  </form>
                </search>

                <div className="flex items-center gap-2">
                  <label htmlFor="category-filter" className="text-xs font-medium text-slate-600">
                    Category:
                  </label>
                  <select
                    id="category-filter"
                    value={categoryFilter}
                    onChange={(e) => {
                      setCategoryFilter(e.target.value);
                      setPage(1);
                    }}
                    className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-800"
                  >
                    <option value="ALL">All Categories</option>
                    {categories.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div
                tabIndex={0}
                role="region"
                aria-labelledby="catalog-table-caption"
                className="overflow-x-auto"
              >
                <table className="w-full text-left border-collapse">
                  <caption id="catalog-table-caption" className="sr-only">
                    Product catalog inventory table
                  </caption>
                  <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase tracking-wider text-slate-600">
                    <tr>
                      <th scope="col" className="py-3 px-4 font-semibold">
                        <button type="button" onClick={() => handleSort("sku")} className="cursor-pointer hover:text-slate-900">
                          SKU {sortBy === "sku" ? (sortDir === "asc" ? "↑" : "↓") : ""}
                        </button>
                      </th>
                      <th scope="col" className="py-3 px-4 font-semibold">
                        <button type="button" onClick={() => handleSort("name")} className="cursor-pointer hover:text-slate-900">
                          Product {sortBy === "name" ? (sortDir === "asc" ? "↑" : "↓") : ""}
                        </button>
                      </th>
                      <th scope="col" className="py-3 px-4 font-semibold">
                        Category
                      </th>
                      <th scope="col" className="py-3 px-4 font-semibold text-right">
                        <button type="button" onClick={() => handleSort("price")} className="cursor-pointer hover:text-slate-900">
                          Price {sortBy === "price" ? (sortDir === "asc" ? "↑" : "↓") : ""}
                        </button>
                      </th>
                      <th scope="col" className="py-3 px-4 font-semibold text-right">
                        <button type="button" onClick={() => handleSort("stock")} className="cursor-pointer hover:text-slate-900">
                          Stock {sortBy === "stock" ? (sortDir === "asc" ? "↑" : "↓") : ""}
                        </button>
                      </th>
                      {canEdit ? (
                        <th scope="col" className="py-3 px-4 font-semibold text-right no-print">
                          Actions
                        </th>
                      ) : null}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 text-sm">
                    {products.length === 0 ? (
                      <tr>
                        <td colSpan={canEdit ? 6 : 5} className="py-10 text-center text-slate-500">
                          {isLoadingTable ? "Loading catalog..." : "No matching products found."}
                        </td>
                      </tr>
                    ) : (
                      products.map((item) => (
                        <tr key={item.id} className="hover:bg-slate-50/70">
                          <td className="py-3 px-4 font-mono text-xs font-semibold text-slate-800 whitespace-nowrap">
                            {item.sku}
                          </td>
                          <td className="py-3 px-4 max-w-md">
                            <div className="font-medium text-slate-900">{item.name}</div>
                            {item.description ? (
                              <div className="text-xs text-slate-500 mt-0.5 line-clamp-2">
                                {item.description}
                              </div>
                            ) : null}
                            {item.tags.length > 0 ? (
                              <div className="flex flex-wrap gap-1 mt-1">
                                {item.tags.map((tag) => (
                                  <span
                                    key={tag}
                                    className="text-xs bg-slate-100 text-slate-600 border border-slate-200 rounded px-1.5 py-0.5"
                                  >
                                    {tag}
                                  </span>
                                ))}
                              </div>
                            ) : null}
                          </td>
                          <td className="py-3 px-4 text-slate-700 whitespace-nowrap">{item.category}</td>
                          <td className="py-3 px-4 text-right font-medium tabular-nums whitespace-nowrap">
                            ${item.price}
                          </td>
                          <td className="py-3 px-4 text-right tabular-nums whitespace-nowrap">
                            <span
                              className={`inline-block px-2 py-0.5 rounded-full text-xs font-medium ${
                                item.stock < 15
                                  ? "bg-amber-50 text-amber-800 border border-amber-200"
                                  : "bg-slate-100 text-slate-700"
                              }`}
                            >
                              {item.stock}
                            </span>
                          </td>
                          {canEdit ? (
                            <td className="py-3 px-4 text-right whitespace-nowrap no-print">
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  disabled={enrichingId === item.id}
                                  onClick={() => handleEnrich(item)}
                                  title="Generate AI description and tags"
                                  aria-label={`AI Enrich ${item.sku}`}
                                  className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs px-2 py-1 cursor-pointer disabled:opacity-50"
                                >
                                  <Sparkles className="w-3.5 h-3.5 text-blue-700" aria-hidden="true" />
                                  {enrichingId === item.id ? "Enriching..." : "AI Enrich"}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingProduct(item);
                                    setProductModalOpen(true);
                                  }}
                                  aria-label={`Edit ${item.sku}`}
                                  className="rounded-md border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 p-1.5 cursor-pointer"
                                >
                                  <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                                </button>
                                {canDelete ? (
                                  <button
                                    type="button"
                                    onClick={() => setDeleteTarget(item)}
                                    aria-label={`Delete ${item.sku}`}
                                    className="rounded-md border border-slate-200 bg-white hover:bg-red-50 text-red-700 p-1.5 cursor-pointer"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                                  </button>
                                ) : null}
                              </div>
                            </td>
                          ) : null}
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>

              <div className="px-4 py-3 border-t border-slate-200 flex items-center justify-between text-xs text-slate-600 no-print">
                <span>
                  Showing page {page} of {totalPages} ({totalFiltered} total items)
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={page <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    className="rounded-md border border-slate-300 bg-white hover:bg-slate-50 disabled:opacity-40 px-2.5 py-1 font-medium cursor-pointer"
                  >
                    Previous
                  </button>
                  <button
                    type="button"
                    disabled={page >= totalPages}
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    className="rounded-md border border-slate-300 bg-white hover:bg-slate-50 disabled:opacity-40 px-2.5 py-1 font-medium cursor-pointer"
                  >
                    Next
                  </button>
                </div>
              </div>
            </div>
          ) : null}

          {activeTab === "imports" ? (
            <div role="tabpanel" aria-labelledby="tab-imports" className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <caption className="sr-only">CSV import job history</caption>
                <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase tracking-wider text-slate-600">
                  <tr>
                    <th scope="col" className="py-3 px-4 font-semibold">File</th>
                    <th scope="col" className="py-3 px-4 font-semibold">Uploaded By</th>
                    <th scope="col" className="py-3 px-4 font-semibold text-right">Total</th>
                    <th scope="col" className="py-3 px-4 font-semibold text-right">Upserted</th>
                    <th scope="col" className="py-3 px-4 font-semibold text-right">Failed</th>
                    <th scope="col" className="py-3 px-4 font-semibold">Status</th>
                    <th scope="col" className="py-3 px-4 font-semibold text-right">Error Report</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-sm">
                  {importJobs.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-10 text-center text-slate-500">
                        No CSV import jobs recorded yet.
                      </td>
                    </tr>
                  ) : (
                    importJobs.map((job) => (
                      <tr key={job.id}>
                        <td className="py-3 px-4 font-medium text-slate-900">
                          <div>{job.fileName}</div>
                          <div className="text-xs text-slate-500">
                            {new Date(job.createdAt).toLocaleString()}
                          </div>
                        </td>
                        <td className="py-3 px-4 text-slate-700">
                          {job.uploadedBy.name} ({job.uploadedBy.role})
                        </td>
                        <td className="py-3 px-4 text-right tabular-nums">{job.totalRows}</td>
                        <td className="py-3 px-4 text-right tabular-nums text-emerald-700 font-medium">
                          {job.successRows}
                        </td>
                        <td className="py-3 px-4 text-right tabular-nums text-red-700 font-medium">
                          {job.failedRows}
                        </td>
                        <td className="py-3 px-4">
                          <span
                            className={`text-xs font-semibold px-2 py-0.5 rounded-full ${
                              job.status === "COMPLETED"
                                ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                                : job.status === "PARTIAL"
                                  ? "bg-amber-50 text-amber-800 border border-amber-200"
                                  : "bg-red-50 text-red-700 border border-red-200"
                            }`}
                          >
                            {job.status}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right">
                          {job.failedRows > 0 ? (
                            <a
                              href={`/api/imports/${job.id}/errors`}
                              className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:underline"
                            >
                              <Download className="w-3.5 h-3.5" aria-hidden="true" />
                              Errors CSV
                            </a>
                          ) : (
                            <span className="text-xs text-slate-400">None</span>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          ) : null}

          {activeTab === "audit" ? (
            <div role="tabpanel" aria-labelledby="tab-audit" className="divide-y divide-slate-200">
              {auditLogs.length === 0 ? (
                <div className="py-10 text-center text-sm text-slate-500">No audit logs found.</div>
              ) : (
                auditLogs.map((log) => (
                  <div key={log.id} className="px-4 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-sm">
                    <div className="flex items-start gap-2.5">
                      <History className="w-4 h-4 text-slate-400 mt-0.5 shrink-0" aria-hidden="true" />
                      <div>
                        <span className="font-mono text-xs font-semibold bg-slate-100 border border-slate-200 rounded px-1.5 py-0.5 mr-2">
                          {log.action}
                        </span>
                        <span className="text-slate-800">{log.details}</span>
                      </div>
                    </div>
                    <div className="text-xs text-slate-500 shrink-0">
                      {log.user.name} ({log.user.role}) &bull; {new Date(log.createdAt).toLocaleString()}
                    </div>
                  </div>
                ))
              )}
            </div>
          ) : null}
        </div>
      </main>

      <CsvUploadModal
        open={csvModalOpen}
        onClose={() => setCsvModalOpen(false)}
        onSuccess={() => {
          void loadProducts();
          void loadImports();
        }}
      />

      <ProductFormModal
        open={productModalOpen}
        product={editingProduct}
        onClose={() => {
          setProductModalOpen(false);
          setEditingProduct(null);
        }}
        onSaved={() => {
          setStatusMessage({
            type: "ok",
            text: editingProduct ? `Updated ${editingProduct.sku}.` : "Product created successfully.",
          });
          void loadProducts();
        }}
      />

      <ModalDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        titleId="delete-confirm-title"
        title="Confirm Product Deletion"
      >
        <div className="space-y-4">
          <p className="text-sm text-slate-700">
            Are you sure you want to delete{" "}
            <strong className="font-mono">{deleteTarget?.sku}</strong> ({deleteTarget?.name})? This action
            removes the SKU from the catalog and records an audit entry.
          </p>
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              autoFocus
              onClick={() => setDeleteTarget(null)}
              className="rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-sm font-medium px-3.5 py-2 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={isDeleting}
              onClick={handleConfirmDelete}
              className="rounded-lg bg-red-600 hover:bg-red-700 disabled:opacity-60 text-white text-sm font-medium px-4 py-2 cursor-pointer"
            >
              {isDeleting ? "Deleting..." : "Delete Product"}
            </button>
          </div>
        </div>
      </ModalDialog>
    </div>
  );
}
