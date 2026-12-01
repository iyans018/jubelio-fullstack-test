'use client';

import type { Adjustment } from '@/lib/types';

interface AdjustmentTableProps {
  items: Adjustment[];
  onEdit: (adjustment: Adjustment) => void;
  onDelete: (adjustment: Adjustment) => void;
}

export function AdjustmentTable({
  items,
  onEdit,
  onDelete,
}: AdjustmentTableProps) {
  if (items.length === 0) {
    return (
      <p className="rounded-lg border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500">
        No adjustments yet.
      </p>
    );
  }

  return (
    <div className="overflow-x-auto rounded-xl border border-slate-200">
      <table className="min-w-full divide-y divide-slate-200 text-sm">
        <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
          <tr>
            <th className="px-4 py-3">ID</th>
            <th className="px-4 py-3">SKU</th>
            <th className="px-4 py-3">Product</th>
            <th className="px-4 py-3 text-right">Qty</th>
            <th className="px-4 py-3">Note</th>
            <th className="px-4 py-3 text-right">Actions</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 bg-white">
          {items.map((adjustment) => (
            <tr key={adjustment.id} className="hover:bg-slate-50">
              <td className="px-4 py-3 font-mono text-xs text-slate-500">
                #{adjustment.id}
              </td>
              <td className="px-4 py-3 font-mono text-xs text-slate-700">
                {adjustment.sku}
              </td>
              <td className="px-4 py-3 text-slate-700">
                {adjustment.product_title ?? '—'}
              </td>
              <td
                className={`px-4 py-3 text-right font-semibold ${
                  adjustment.qty > 0 ? 'text-emerald-600' : 'text-red-600'
                }`}
              >
                {adjustment.qty > 0 ? `+${adjustment.qty}` : adjustment.qty}
              </td>
              <td className="px-4 py-3 text-slate-500">{adjustment.note ?? '—'}</td>
              <td className="px-4 py-3">
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => onEdit(adjustment)}
                    className="rounded-md border border-slate-300 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => onDelete(adjustment)}
                    className="rounded-md border border-red-200 px-2.5 py-1 text-xs font-medium text-red-600 hover:bg-red-50"
                  >
                    Delete
                  </button>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
