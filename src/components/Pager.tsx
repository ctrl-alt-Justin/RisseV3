import { ChevronLeft, ChevronRight } from 'lucide-react'

/** How many page-number buttons show at once; the window slides with the current page. */
const WINDOW = 3

/**
 * Prev / up to three page numbers / Next. Pages are 0-based internally,
 * shown 1-based. Renders nothing when everything fits on one page.
 */
export function Pager({
  page,
  pageCount,
  onChange,
  label,
}: {
  page: number
  pageCount: number
  onChange: (page: number) => void
  /** What is being paged, for screen readers (e.g. "Logs"). */
  label: string
}) {
  if (pageCount <= 1) return null

  const start = Math.min(Math.max(0, page - 1), Math.max(0, pageCount - WINDOW))
  const pages = Array.from({ length: Math.min(WINDOW, pageCount) }, (_, i) => start + i)

  const arrow =
    'flex size-36 items-center justify-center rounded-full border border-muted text-ink transition-colors hover:bg-chip/60 disabled:pointer-events-none disabled:opacity-35'

  return (
    <nav aria-label={`${label} pages`} className="flex items-center gap-8">
      <button type="button" aria-label="Previous page" disabled={page === 0} onClick={() => onChange(page - 1)} className={arrow}>
        <ChevronLeft className="size-18" aria-hidden />
      </button>
      {pages.map((p) => (
        <button
          key={p}
          type="button"
          aria-label={`Page ${p + 1}`}
          aria-current={p === page ? 'page' : undefined}
          onClick={() => onChange(p)}
          className={`flex size-36 items-center justify-center rounded-full text-body leading-none transition-colors ${
            p === page ? 'bg-orange text-paper' : 'text-muted hover:bg-chip/60 hover:text-ink'
          }`}
        >
          {p + 1}
        </button>
      ))}
      <button
        type="button"
        aria-label="Next page"
        disabled={page >= pageCount - 1}
        onClick={() => onChange(page + 1)}
        className={arrow}
      >
        <ChevronRight className="size-18" aria-hidden />
      </button>
    </nav>
  )
}

/** Slice `items` to one page; clamps the page if the list shrank. */
export function paginate<T>(items: T[], page: number, size: number) {
  const pageCount = Math.max(1, Math.ceil(items.length / size))
  const current = Math.min(page, pageCount - 1)
  return { current, pageCount, items: items.slice(current * size, current * size + size) }
}
