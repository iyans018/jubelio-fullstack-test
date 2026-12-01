'use client';

interface PaginationProps {
  page: number;
  totalPages: number;
  total?: number;
  disabled?: boolean;
  onChange: (page: number) => void;
}

export function Pagination({
  page,
  totalPages,
  total,
  disabled = false,
  onChange,
}: PaginationProps) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 text-sm text-slate-600">
      <span>
        Page {page} of {totalPages}
        {typeof total === 'number' ? ` · ${total} item(s)` : null}
      </span>
      <div className="flex gap-2">
        <button
          type="button"
          disabled={disabled || page <= 1}
          onClick={() => onChange(page - 1)}
          className="rounded-md border border-slate-300 px-3 py-1.5 disabled:cursor-not-allowed disabled:opacity-40"
        >
          Previous
        </button>
        <button
          type="button"
          disabled={disabled || page >= totalPages}
          onClick={() => onChange(page + 1)}
          className="rounded-md border border-slate-300 px-3 py-1.5 disabled:cursor-not-allowed disabled:opacity-40"
        >
          Next
        </button>
      </div>
    </div>
  );
}
