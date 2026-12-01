'use client';

import { useEffect, useRef, useState } from 'react';
import { CardGrid } from '@/components/CardGrid';
import { ErrorBanner } from '@/components/ErrorBanner';
import { Modal } from '@/components/Modal';
import type { Product } from '@/lib/types';
import { useProductsStore } from '@/store/products';

const inputClass =
  'w-full rounded-md border border-slate-300 px-3 py-2 text-sm outline-none focus:border-slate-500';

export default function ProductsPage() {
  const items = useProductsStore((state) => state.items);
  const hasMore = useProductsStore((state) => state.hasMore);
  const loading = useProductsStore((state) => state.loading);
  const importing = useProductsStore((state) => state.importing);
  const error = useProductsStore((state) => state.error);
  const notice = useProductsStore((state) => state.notice);
  const search = useProductsStore((state) => state.search);
  const loadFirstPage = useProductsStore((state) => state.loadFirstPage);
  const loadMore = useProductsStore((state) => state.loadMore);
  const createProduct = useProductsStore((state) => state.createProduct);
  const deleteProduct = useProductsStore((state) => state.deleteProduct);
  const importFromDummyJson = useProductsStore((state) => state.importFromDummyJson);
  const clearFeedback = useProductsStore((state) => state.clearFeedback);

  const [term, setTerm] = useState(search);
  const [detail, setDetail] = useState<Product | null>(null);
  const [addOpen, setAddOpen] = useState(false);
  const sentinelRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    void loadFirstPage('');
  }, [loadFirstPage]);

  useEffect(() => {
    // Re-arm the observer after each load: if the sentinel was already visible
    // while page 1 was still loading, `loadMore()` bailed out and no further
    // intersection event would ever fire until the user scrolled again.
    if (loading || !hasMore) return;

    const sentinel = sentinelRef.current;
    if (!sentinel) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          void loadMore();
        }
      },
      { rootMargin: '200px' },
    );

    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [loading, hasMore, items.length, loadMore]);

  async function handleDelete(product: Product) {
    const confirmed = window.confirm(
      `Delete "${product.title}" (${product.sku}) and all of its adjustments?`,
    );
    if (confirmed) await deleteProduct(product.sku);
  }

  return (
    <section className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Products</h1>
          <p className="mt-1 text-sm text-slate-600">
            Infinite scroll, {items.length} loaded so far.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => void importFromDummyJson()}
            disabled={importing}
            className="rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white disabled:opacity-60"
          >
            {importing ? 'Importing…' : 'Import from DummyJSON'}
          </button>
          <button
            type="button"
            onClick={() => setAddOpen(true)}
            className="rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100"
          >
            Add product
          </button>
        </div>
      </header>

      <ErrorBanner message={error} onDismiss={clearFeedback} />
      <ErrorBanner kind="success" message={notice} onDismiss={clearFeedback} />

      <form
        className="flex gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          void loadFirstPage(term.trim());
        }}
      >
        <input
          value={term}
          onChange={(event) => setTerm(event.target.value)}
          placeholder="Search by SKU or title…"
          className={inputClass}
        />
        <button
          type="submit"
          className="shrink-0 rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100"
        >
          Search
        </button>
      </form>

      <CardGrid
        products={items}
        onDetail={setDetail}
        onDelete={(product) => void handleDelete(product)}
      />

      {loading ? (
        <p className="text-center text-sm text-slate-500">Loading…</p>
      ) : null}

      {!loading && items.length === 0 ? (
        <p className="rounded-lg border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500">
          No products yet. Use “Import from DummyJSON” or add one manually.
        </p>
      ) : null}

      {!loading && !hasMore && items.length > 0 ? (
        <p className="text-center text-xs uppercase tracking-wide text-slate-400">
          End of catalog
        </p>
      ) : null}

      <div ref={sentinelRef} aria-hidden className="h-px w-full" />

      <Modal
        open={detail !== null}
        title={detail?.title ?? 'Product detail'}
        onClose={() => setDetail(null)}
      >
        {detail ? (
          <div className="space-y-3 text-sm">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={detail.image}
              alt={detail.title}
              className="mx-auto h-48 object-contain"
            />
            <dl className="grid grid-cols-[7rem_1fr] gap-y-2">
              <dt className="text-slate-500">SKU</dt>
              <dd className="font-mono">{detail.sku}</dd>
              <dt className="text-slate-500">Price</dt>
              <dd>${Number(detail.price).toFixed(2)}</dd>
              <dt className="text-slate-500">Stock</dt>
              <dd>{detail.stock}</dd>
              <dt className="text-slate-500">Description</dt>
              <dd>{detail.description ?? '—'}</dd>
            </dl>
          </div>
        ) : null}
      </Modal>

      <Modal
        open={addOpen}
        title="Add product"
        onClose={() => setAddOpen(false)}
      >
        <AddProductForm
          error={error}
          onSubmit={async (payload) => {
            const ok = await createProduct(payload);
            return ok;
          }}
          onCancel={() => setAddOpen(false)}
        />
      </Modal>
    </section>
  );
}

interface AddProductFormProps {
  error: string | null;
  onCancel: () => void;
  onSubmit: (payload: {
    sku: string;
    title: string;
    image: string;
    price: number;
    description: string | null;
  }) => Promise<boolean>;
}

function AddProductForm({ error, onCancel, onSubmit }: AddProductFormProps) {
  const [form, setForm] = useState({
    sku: '',
    title: '',
    image: '',
    price: '',
    description: '',
  });
  const [localError, setLocalError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  function update(field: keyof typeof form, value: string) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLocalError(null);

    const price = Number(form.price);
    if (
      !form.sku.trim() ||
      !form.title.trim() ||
      !form.image.trim() ||
      !Number.isFinite(price)
    ) {
      setLocalError('SKU, title, image URL and a numeric price are required.');
      return;
    }

    setSubmitting(true);
    const ok = await onSubmit({
      sku: form.sku.trim(),
      title: form.title.trim(),
      image: form.image.trim(),
      price,
      description: form.description.trim() || null,
    });
    setSubmitting(false);

    if (ok) onCancel();
  }

  return (
    <form className="space-y-3" onSubmit={(event) => void handleSubmit(event)}>
      <ErrorBanner message={localError ?? error} />
      <label className="block text-sm">
        <span className="mb-1 block text-slate-600">SKU</span>
        <input
          className={inputClass}
          value={form.sku}
          onChange={(event) => update('sku', event.target.value)}
          placeholder="SKU-123"
        />
      </label>
      <label className="block text-sm">
        <span className="mb-1 block text-slate-600">Title</span>
        <input
          className={inputClass}
          value={form.title}
          onChange={(event) => update('title', event.target.value)}
        />
      </label>
      <label className="block text-sm">
        <span className="mb-1 block text-slate-600">Image URL</span>
        <input
          className={inputClass}
          value={form.image}
          onChange={(event) => update('image', event.target.value)}
          placeholder="https://…"
        />
      </label>
      <div className="grid grid-cols-2 gap-3">
        <label className="block text-sm">
          <span className="mb-1 block text-slate-600">Price</span>
          <input
            className={inputClass}
            value={form.price}
            onChange={(event) => update('price', event.target.value)}
            inputMode="decimal"
          />
        </label>
        <label className="block text-sm">
          <span className="mb-1 block text-slate-600">Description</span>
          <input
            className={inputClass}
            value={form.description}
            onChange={(event) => update('description', event.target.value)}
          />
        </label>
      </div>
      <div className="flex justify-end gap-2 pt-2">
        <button
          type="button"
          onClick={onCancel}
          className="rounded-md border border-slate-300 px-4 py-2 text-sm"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={submitting}
          className="rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white disabled:opacity-60"
        >
          {submitting ? 'Saving…' : 'Save product'}
        </button>
      </div>
    </form>
  );
}
