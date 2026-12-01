'use client';

import { useEffect, useState } from 'react';
import { AdjustmentTable } from '@/components/AdjustmentTable';
import { ErrorBanner } from '@/components/ErrorBanner';
import { Modal } from '@/components/Modal';
import { Pagination } from '@/components/Pagination';
import type { Adjustment } from '@/lib/types';
import { useAdjustmentsStore } from '@/store/adjustments';

const inputClass =
  'w-full rounded-md border border-slate-300 px-3 py-2 text-sm outline-none focus:border-slate-500';

export default function AdjustmentsPage() {
  const items = useAdjustmentsStore((state) => state.items);
  const page = useAdjustmentsStore((state) => state.page);
  const total = useAdjustmentsStore((state) => state.total);
  const totalPages = useAdjustmentsStore((state) => state.totalPages);
  const loading = useAdjustmentsStore((state) => state.loading);
  const error = useAdjustmentsStore((state) => state.error);
  const notice = useAdjustmentsStore((state) => state.notice);
  const fetchPage = useAdjustmentsStore((state) => state.fetchPage);
  const createAdjustment = useAdjustmentsStore((state) => state.createAdjustment);
  const updateAdjustment = useAdjustmentsStore((state) => state.updateAdjustment);
  const deleteAdjustment = useAdjustmentsStore((state) => state.deleteAdjustment);
  const clearFeedback = useAdjustmentsStore((state) => state.clearFeedback);

  const [form, setForm] = useState({ sku: '', qty: '', note: '' });
  const [localError, setLocalError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [editing, setEditing] = useState<Adjustment | null>(null);

  useEffect(() => {
    void fetchPage(1);
  }, [fetchPage]);

  async function handleCreate(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLocalError(null);

    const qty = Number(form.qty);
    if (!form.sku.trim() || !Number.isInteger(qty) || qty === 0) {
      setLocalError('SKU and a non-zero integer qty are required.');
      return;
    }

    setSubmitting(true);
    const ok = await createAdjustment({
      sku: form.sku.trim(),
      qty,
      note: form.note.trim() || null,
    });
    setSubmitting(false);

    if (ok) setForm({ sku: '', qty: '', note: '' });
  }

  async function handleDelete(adjustment: Adjustment) {
    const confirmed = window.confirm(
      `Delete adjustment #${adjustment.id} (${adjustment.qty > 0 ? '+' : ''}${adjustment.qty})?`,
    );
    if (confirmed) await deleteAdjustment(adjustment.id);
  }

  return (
    <section className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight">Stock adjustments</h1>
        <p className="mt-1 text-sm text-slate-600">
          Positive qty = stock in, negative qty = stock out. Stock can never go
          below 0.
        </p>
      </header>

      <ErrorBanner message={error} onDismiss={clearFeedback} />
      <ErrorBanner kind="success" message={notice} onDismiss={clearFeedback} />

      <form
        className="grid gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:grid-cols-[1fr_8rem_1fr_auto]"
        onSubmit={(event) => void handleCreate(event)}
      >
        <input
          className={inputClass}
          placeholder="SKU"
          value={form.sku}
          onChange={(event) => setForm({ ...form, sku: event.target.value })}
        />
        <input
          className={inputClass}
          placeholder="Qty (+/-)"
          inputMode="numeric"
          value={form.qty}
          onChange={(event) => setForm({ ...form, qty: event.target.value })}
        />
        <input
          className={inputClass}
          placeholder="Note (optional)"
          value={form.note}
          onChange={(event) => setForm({ ...form, note: event.target.value })}
        />
        <button
          type="submit"
          disabled={submitting}
          className="rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white disabled:opacity-60"
        >
          {submitting ? 'Saving…' : 'Add'}
        </button>
        {localError ? (
          <p className="text-sm text-red-600 sm:col-span-4">{localError}</p>
        ) : null}
      </form>

      {loading ? (
        <p className="text-center text-sm text-slate-500">Loading…</p>
      ) : (
        <AdjustmentTable
          items={items}
          onEdit={setEditing}
          onDelete={(adjustment) => void handleDelete(adjustment)}
        />
      )}

      <Pagination
        page={page}
        totalPages={totalPages}
        total={total}
        disabled={loading}
        onChange={(next) => void fetchPage(next)}
      />

      <Modal
        open={editing !== null}
        title={`Edit adjustment #${editing?.id ?? ''}`}
        onClose={() => setEditing(null)}
      >
        {editing ? (
          <EditAdjustmentForm
            adjustment={editing}
            error={error}
            onCancel={() => setEditing(null)}
            onSubmit={async (patch) => {
              const ok = await updateAdjustment(editing.id, patch);
              if (ok) setEditing(null);
            }}
          />
        ) : null}
      </Modal>
    </section>
  );
}

interface EditAdjustmentFormProps {
  adjustment: Adjustment;
  error: string | null;
  onCancel: () => void;
  onSubmit: (patch: { qty: number; note: string | null }) => Promise<void>;
}

function EditAdjustmentForm({
  adjustment,
  error,
  onCancel,
  onSubmit,
}: EditAdjustmentFormProps) {
  const [qty, setQty] = useState(String(adjustment.qty));
  const [note, setNote] = useState(adjustment.note ?? '');
  const [localError, setLocalError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLocalError(null);

    const parsedQty = Number(qty);
    if (!Number.isInteger(parsedQty) || parsedQty === 0) {
      setLocalError('Qty must be a non-zero integer.');
      return;
    }

    setSubmitting(true);
    await onSubmit({ qty: parsedQty, note: note.trim() || null });
    setSubmitting(false);
  }

  return (
    <form className="space-y-3" onSubmit={(event) => void handleSubmit(event)}>
      <ErrorBanner message={localError ?? error} />
      <p className="text-sm text-slate-600">
        Product <span className="font-mono">{adjustment.sku}</span>
      </p>
      <label className="block text-sm">
        <span className="mb-1 block text-slate-600">Qty (+/-)</span>
        <input
          className={inputClass}
          inputMode="numeric"
          value={qty}
          onChange={(event) => setQty(event.target.value)}
        />
      </label>
      <label className="block text-sm">
        <span className="mb-1 block text-slate-600">Note</span>
        <input
          className={inputClass}
          value={note}
          onChange={(event) => setNote(event.target.value)}
        />
      </label>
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
          {submitting ? 'Saving…' : 'Save changes'}
        </button>
      </div>
    </form>
  );
}
