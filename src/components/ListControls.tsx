import { Check, X } from 'lucide-react'
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { IconButton } from './ui'
import { useDismiss } from './useDismiss'

/*
 * Header list controls shared by Notebooks, a project, and Modules:
 * the binoculars (search), filter and sort icons.
 */

type IconSize = 44 | 48 | 49

/** Small orange dot on an icon button when its control is changed from the default. */
function ActiveDot() {
  return (
    <span
      aria-hidden
      className="pointer-events-none absolute top-4 right-4 size-10 rounded-full bg-orange ring-2 ring-paper"
    />
  )
}

/** Case-insensitive "does any field contain the query" (empty query matches everything). */
export function matches(query: string, ...fields: (string | null | undefined)[]) {
  const q = query.trim().toLowerCase()
  return !q || fields.some((f) => f?.toLowerCase().includes(q))
}

/**
 * Binoculars that open an inline search box to their left. Escape or × clears
 * and closes it; clicking away closes it only when it's empty.
 */
export function SearchToggle({
  value,
  onChange,
  label,
  placeholder = 'Search…',
  icon,
  size = 48,
}: {
  value: string
  onChange: (value: string) => void
  /** e.g. "Search notebooks" */
  label: string
  placeholder?: string
  icon: string
  size?: IconSize
}) {
  const [open, setOpen] = useState(!!value)
  const ref = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  const clear = () => {
    onChange('')
    setOpen(false)
  }
  const closeIfEmpty = useCallback(() => {
    if (!value.trim()) setOpen(false)
  }, [value])
  useDismiss(ref, open, closeIfEmpty)

  useEffect(() => {
    if (open) inputRef.current?.focus()
  }, [open])

  return (
    <div ref={ref} role="search" className="flex items-center gap-6">
      {open && (
        <label className="flex h-40 w-280 items-center rounded-full border border-muted bg-white pr-6 pl-16 focus-within:border-orange motion-safe:animate-[recall-pop_150ms_ease-out]">
          <span className="sr-only">{label}</span>
          <input
            ref={inputRef}
            type="search"
            value={value}
            onChange={(e) => onChange(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                e.stopPropagation()
                clear()
              }
            }}
            placeholder={placeholder}
            className="min-w-0 flex-1 bg-transparent text-body text-ink caret-orange outline-none placeholder:text-muted [&::-webkit-search-cancel-button]:hidden"
          />
          {value && (
            <button
              type="button"
              onClick={clear}
              aria-label="Clear search"
              className="flex size-28 shrink-0 items-center justify-center rounded-full text-subtle hover:bg-chip/60 hover:text-ink"
            >
              <X className="size-16" />
            </button>
          )}
        </label>
      )}
      <div className="relative">
        <IconButton
          icon={icon}
          size={size}
          label={label}
          aria-expanded={open}
          onClick={() => (open ? clear() : setOpen(true))}
        />
        {!open && value && <ActiveDot />}
      </div>
    </div>
  )
}

/** A dropdown panel anchored under an icon button. */
function IconDropdown({
  icon,
  size,
  label,
  active,
  title,
  children,
}: {
  icon: string
  size: IconSize
  label: string
  active: boolean
  title: string
  children: (close: () => void) => ReactNode
}) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const close = useCallback(() => setOpen(false), [])
  useDismiss(ref, open, close)

  return (
    <div ref={ref} className="relative">
      <IconButton
        icon={icon}
        size={size}
        label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      />
      {active && <ActiveDot />}
      {open && (
        <div className="absolute top-full right-0 z-30 mt-8 w-240 overflow-hidden rounded-control bg-paper py-8 shadow-card motion-safe:animate-[recall-pop_150ms_ease-out]">
          <p className="px-18 pt-2 pb-6 text-caption leading-[1.2] font-bold text-orange">{title}</p>
          {children(close)}
        </div>
      )}
    </div>
  )
}

const row =
  'flex h-40 w-full items-center gap-10 px-18 text-left text-body leading-[1.2] text-ink transition-colors hover:bg-chip/50'

export type SortOption<T> = { id: string; label: string; compare: (a: T, b: T) => number }

/** Sort icon with a single-choice list. The first option is the default (no dot). */
export function SortMenu<T>({
  options,
  value,
  onChange,
  icon,
  size = 48,
}: {
  options: SortOption<T>[]
  value: string
  onChange: (id: string) => void
  icon: string
  size?: IconSize
}) {
  const current = options.find((o) => o.id === value) ?? options[0]
  return (
    <IconDropdown
      icon={icon}
      size={size}
      label={`Sort: ${current.label}`}
      active={current.id !== options[0].id}
      title="Sort by"
    >
      {(close) => (
        <div role="menu" aria-label="Sort by">
          {options.map((o) => (
            <button
              key={o.id}
              type="button"
              role="menuitemradio"
              aria-checked={o.id === current.id}
              onClick={() => {
                onChange(o.id)
                close()
              }}
              className={row}
            >
              <span className="flex size-18 shrink-0 items-center justify-center">
                {o.id === current.id && <Check className="size-18 text-orange" />}
              </span>
              <span className={o.id === current.id ? 'font-bold' : ''}>{o.label}</span>
            </button>
          ))}
        </div>
      )}
    </IconDropdown>
  )
}

/** Sort a copy of `items` by the chosen option (stable; unknown id = first option). */
export function sortBy<T>(items: T[], options: SortOption<T>[], id: string) {
  const option = options.find((o) => o.id === id) ?? options[0]
  return [...items].sort(option.compare)
}

/** Filter icon with a checklist; nothing ticked = no filter. */
export function FilterMenu({
  options,
  value,
  onChange,
  icon,
  size = 48,
  title = 'Filter',
}: {
  options: { id: string; label: string }[]
  value: string[]
  onChange: (ids: string[]) => void
  icon: string
  size?: IconSize
  title?: string
}) {
  return (
    <IconDropdown
      icon={icon}
      size={size}
      label={value.length ? `Filter (${value.length} on)` : 'Filter'}
      active={value.length > 0}
      title={title}
    >
      {() => (
        <div role="group" aria-label={title}>
          {options.map((o) => {
            const on = value.includes(o.id)
            return (
              <button
                key={o.id}
                type="button"
                role="menuitemcheckbox"
                aria-checked={on}
                onClick={() => onChange(on ? value.filter((v) => v !== o.id) : [...value, o.id])}
                className={row}
              >
                <span
                  className={`flex size-18 shrink-0 items-center justify-center rounded-[0.4rem] border ${
                    on ? 'border-orange bg-orange text-paper' : 'border-muted'
                  }`}
                >
                  {on && <Check className="size-14" strokeWidth={3} />}
                </span>
                {o.label}
              </button>
            )
          })}
          {value.length > 0 && (
            <button
              type="button"
              onClick={() => onChange([])}
              className="mt-4 w-full px-18 py-6 text-left text-caption text-subtle hover:text-ink"
            >
              Clear filters
            </button>
          )}
        </div>
      )}
    </IconDropdown>
  )
}

/** Sort options shared by logs (title) and projects (name). */
export function dateNameSorts<T extends { created_at: string }>(name: (x: T) => string): SortOption<T>[] {
  return [
    { id: 'newest', label: 'Newest first', compare: (a, b) => b.created_at.localeCompare(a.created_at) },
    { id: 'oldest', label: 'Oldest first', compare: (a, b) => a.created_at.localeCompare(b.created_at) },
    { id: 'az', label: 'Name A–Z', compare: (a, b) => name(a).localeCompare(name(b)) },
    { id: 'za', label: 'Name Z–A', compare: (a, b) => name(b).localeCompare(name(a)) },
  ]
}
