'use client';

interface BannerProps {
  kind?: 'error' | 'success';
  message: string | null;
  onDismiss?: () => void;
}

export function ErrorBanner({ kind = 'error', message, onDismiss }: BannerProps) {
  if (!message) return null;

  const styles =
    kind === 'error'
      ? 'border-red-200 bg-red-50 text-red-800'
      : 'border-emerald-200 bg-emerald-50 text-emerald-800';

  return (
    <div
      role="alert"
      className={`flex items-start justify-between gap-4 rounded-lg border px-4 py-3 text-sm ${styles}`}
    >
      <span className="whitespace-pre-wrap">{message}</span>
      {onDismiss ? (
        <button
          type="button"
          onClick={onDismiss}
          className="shrink-0 font-medium underline underline-offset-2"
        >
          Dismiss
        </button>
      ) : null}
    </div>
  );
}
