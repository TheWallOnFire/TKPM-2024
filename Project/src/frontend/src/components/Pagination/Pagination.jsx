import { ChevronLeft, ChevronRight } from 'lucide-react';

function buildPageList(page, totalPages) {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, i) => i + 1);
  }

  const pages = [1];
  const start = Math.max(2, page - 1);
  const end = Math.min(totalPages - 1, page + 1);

  if (start > 2) pages.push('start-ellipsis');
  for (let p = start; p <= end; p += 1) pages.push(p);
  if (end < totalPages - 1) pages.push('end-ellipsis');
  pages.push(totalPages);
  return pages;
}

export default function Pagination({
  page,
  totalPages,
  onPageChange,
  disabled = false,
  hasNext,
  hasPrevious,
}) {
  if (!totalPages || totalPages <= 1) return null;

  const canGoPrevious = hasPrevious ?? page > 1;
  const canGoNext = hasNext ?? page < totalPages;
  const pages = Number.isFinite(totalPages) ? buildPageList(page, totalPages) : [];

  return (
    <nav className="flex flex-wrap items-center justify-center gap-2 pt-8" aria-label="Pagination">
      <button
        type="button"
        onClick={() => onPageChange(page - 1)}
        disabled={disabled || !canGoPrevious}
        className="inline-flex h-10 items-center gap-2 rounded-lg border border-outline-variant bg-surface px-3 text-sm font-bold text-on-surface-variant transition-colors hover:border-primary hover:text-primary disabled:cursor-not-allowed disabled:opacity-50"
      >
        <ChevronLeft size={16} />
      </button>

      {pages.map(item => (
        typeof item === 'number' ? (
          <button
            type="button"
            key={item}
            onClick={() => onPageChange(item)}
            disabled={disabled || item === page}
            className={`inline-flex h-10 min-w-10 items-center justify-center rounded-lg border px-3 text-sm font-bold transition-colors ${
              item === page
                ? 'border-primary bg-primary text-on-primary'
                : 'border-outline-variant bg-surface text-on-surface-variant hover:border-primary hover:text-primary'
            } disabled:cursor-not-allowed`}
          >
            {item}
          </button>
        ) : (
          <span key={item} className="px-1 text-sm font-bold text-outline-variant">
            ...
          </span>
        )
      ))}

      <button
        type="button"
        onClick={() => onPageChange(page + 1)}
        disabled={disabled || !canGoNext}
        className="inline-flex h-10 items-center gap-2 rounded-lg border border-outline-variant bg-surface px-3 text-sm font-bold text-on-surface-variant transition-colors hover:border-primary hover:text-primary disabled:cursor-not-allowed disabled:opacity-50"
      >
        <ChevronRight size={16} />
      </button>
    </nav>
  );
}
