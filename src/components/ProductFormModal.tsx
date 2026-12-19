"use client";

import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { ModalDialog } from "@/components/ModalDialog";
import type { ProductDTO } from "@/types/catalog";

interface ProductFormModalProps {
  open: boolean;
  product: ProductDTO | null;
  onClose: () => void;
  onSaved: () => void;
}

export function ProductFormModal({ open, product, onClose, onSaved }: ProductFormModalProps) {
  const isEditing = Boolean(product);
  const [sku, setSku] = useState("");
  const [name, setName] = useState("");
  const [category, setCategory] = useState("");
  const [price, setPrice] = useState("");
  const [stock, setStock] = useState("0");
  const [description, setDescription] = useState("");
  const [error, setError] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (product) {
      setSku(product.sku);
      setName(product.name);
      setCategory(product.category);
      setPrice(product.price);
      setStock(String(product.stock));
      setDescription(product.description ?? "");
    } else {
      setSku("");
      setName("");
      setCategory("");
      setPrice("");
      setStock("0");
      setDescription("");
    }
    setError("");
  }, [open, product]);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    setIsSaving(true);

    try {
      const endpoint = isEditing && product ? `/api/products/${product.id}` : "/api/products";
      const method = isEditing ? "PATCH" : "POST";

      const payload = isEditing
        ? {
            name,
            category,
            price: Number(price),
            stock: Number(stock),
            description: description.trim() || null,
          }
        : {
            sku,
            name,
            category,
            price: Number(price),
            stock: Number(stock),
            description: description.trim() || undefined,
          };

      const response = await fetch(endpoint, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = (await response.json()) as { error?: string };
      if (!response.ok) {
        setError(data.error ?? "Unable to save product.");
        return;
      }

      onSaved();
      onClose();
    } catch {
      setError("Network error occurred while saving product.");
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      titleId="product-modal-title"
      title={isEditing ? `Edit Product (${product?.sku})` : "Add New Product"}
    >
      <form onSubmit={handleSubmit} className="space-y-3.5">
        {error ? (
          <div role="alert" className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
            {error}
          </div>
        ) : null}

        {!isEditing ? (
          <div>
            <label htmlFor="prod-sku" className="block text-sm font-medium text-slate-700 mb-1">
              SKU *
            </label>
            <input
              id="prod-sku"
              name="sku"
              type="text"
              required
              autoFocus
              value={sku}
              onChange={(e) => setSku(e.target.value)}
              placeholder="e.g., IND-3001"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono uppercase"
            />
          </div>
        ) : null}

        <div>
          <label htmlFor="prod-name" className="block text-sm font-medium text-slate-700 mb-1">
            Product Name *
          </label>
          <input
            id="prod-name"
            name="name"
            type="text"
            required
            autoFocus={isEditing}
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label htmlFor="prod-category" className="block text-sm font-medium text-slate-700 mb-1">
              Category *
            </label>
            <input
              id="prod-category"
              name="category"
              type="text"
              required
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label htmlFor="prod-price" className="block text-sm font-medium text-slate-700 mb-1">
              Unit Price ($) *
            </label>
            <input
              id="prod-price"
              name="price"
              type="number"
              step="0.01"
              min="0.01"
              required
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm tabular-nums"
            />
          </div>
          <div>
            <label htmlFor="prod-stock" className="block text-sm font-medium text-slate-700 mb-1">
              Stock *
            </label>
            <input
              id="prod-stock"
              name="stock"
              type="number"
              step="1"
              min="0"
              required
              value={stock}
              onChange={(e) => setStock(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm tabular-nums"
            />
          </div>
        </div>

        <div>
          <label htmlFor="prod-desc" className="block text-sm font-medium text-slate-700 mb-1">
            Description
          </label>
          <textarea
            id="prod-desc"
            name="description"
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
        </div>

        <div className="flex items-center justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-sm font-medium px-3.5 py-2 cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={isSaving}
            className="inline-flex items-center gap-2 rounded-lg bg-slate-900 hover:bg-slate-800 disabled:opacity-60 text-white text-sm font-medium px-4 py-2 cursor-pointer"
          >
            {isSaving ? <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" /> : null}
            {isSaving ? "Saving..." : isEditing ? "Save changes" : "Create product"}
          </button>
        </div>
      </form>
    </ModalDialog>
  );
}
