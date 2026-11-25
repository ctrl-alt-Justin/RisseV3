import { X } from 'lucide-react'
import { useId, useRef, useState, type ReactNode } from 'react'

export type ChipOption = { value: string; label: string; hint?: string }

type Props = {
  label: string
  options: ChipOption[]
  selected: string[]
  onChange: (next: string[]) => void
  placeholder?: string
  /** Let the user add a value that isn't in `options` (typed text). */
  allowCustom?: boolean
  disabled?: boolean
  /** Shown before each chip (e.g. a line style swatch). */
  chipPrefix?: ReactNode
}

/**
 * Multi-select as removable chips plus a type-to-filter dropdown.
 * Keyboard: type to filter · ↑/↓ to move · Enter to add · Backspace on empty
 * input removes the last chip · Escape closes.
 */
export function ChipSelect({
  label,
  options,
  selected,
  onChange,
  placeholder = 'Add…',
  allowCustom = false,
  disabled = false,
  chipPrefix,
}: Props) {
  const id = useId()
  const inputRef = useRef<HTMLInputElement>(null)
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(0)

  const labelOf = (v: string) => options.find((o) => o.value === v)?.label ?? v
  const q = query.trim().toLowerCase()
  const available = options.filter((o) => !selected.includes(o.value) && o.label.toLowerCase().includes(q))
  const exact = options.some((o) => o.label.toLowerCase() === q) || selected.some((s) => labelOf(s).toLowerCase() === q)
  const custom = allowCustom && q !== '' && !exact ? query.trim() : null
  const items: ChipOption[] = custom ? [...available, { value: custom, label: `Add “${custom}”` }] : available

  const add = (value: string) => {
    onChange([...selected, value])
    setQuery('')
    setActive(0)
    inputRef.current?.focus()
  }
  const remove = (value: string) => onChange(selected.filter((s) => s !== value))

  return (
    <div className="relative">
      <div
        onClick={() => inputRef.current?.focus()}
        className={`flex min-h-49 w-full flex-wrap items-center gap-6 rounded-control border border-muted bg-white px-10 py-6 transition-colors focus-within:border-orange focus-within:ring-2 focus-within:ring-orange/20 ${
          disabled ? 'opacity-60' : 'cursor-text'
        }`}
      >
        {selected.map((v) => (
          <span key={v} className="flex h-32 items-center gap-6 rounded-full bg-chip pr-6 pl-12 text-caption text-ink">
            {chipPrefix}
            <span className="max-w-260 truncate">{labelOf(v)}</span>
            <button
              type="button"
              disabled={disabled}
              onClick={(e) => {
                e.stopPropagation()
                remove(v)
              }}
              aria-label={`Remove ${labelOf(v)}`}
              className="flex size-20 items-center justify-center rounded-full text-subtle hover:bg-white hover:text-flame"
            >
              <X className="size-14" />
            </button>
          </span>
        ))}
        <input
          ref={inputRef}
          role="combobox"
          aria-label={label}
          aria-expanded={open && items.length > 0}
          aria-controls={`${id}-list`}
          aria-activedescendant={open && items[active] ? `${id}-${active}` : undefined}
          disabled={disabled}
          value={query}
          placeholder={selected.length ? '' : placeholder}
          onChange={(e) => {
            setQuery(e.target.value)
            setActive(0)
            setOpen(true)
          }}
          onFocus={() => setOpen(true)}
          onBlur={() => setOpen(false)}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown') {
              e.preventDefault()
              setOpen(true)
              setActive((a) => Math.min(a + 1, items.length - 1))
            } else if (e.key === 'ArrowUp') {
              e.preventDefault()
              setActive((a) => Math.max(a - 1, 0))
            } else if (e.key === 'Enter') {
              e.preventDefault()
              const item = items[active]
              if (open && item) add(item.value)
            } else if (e.key === 'Escape') {
              setOpen(false)
            } else if (e.key === 'Backspace' && query === '' && selected.length) {
              remove(selected[selected.length - 1])
            }
          }}
          className="h-34 min-w-140 flex-1 bg-transparent px-6 text-body text-ink outline-none placeholder:text-muted"
        />
      </div>

      {open && items.length > 0 && (
        <ul
          id={`${id}-list`}
          role="listbox"
          aria-label={label}
          className="absolute top-full right-0 left-0 z-30 mt-6 max-h-280 overflow-y-auto rounded-control bg-white py-6 shadow-card"
        >
          {items.map((o, i) => (
            <li
              key={o.value + (o.label.startsWith('Add “') ? ':new' : '')}
              id={`${id}-${i}`}
              role="option"
              aria-selected={i === active}
              onMouseDown={(e) => e.preventDefault()} // keep focus in the input
              onMouseEnter={() => setActive(i)}
              onClick={() => add(o.value)}
              className={`flex cursor-pointer items-center justify-between gap-12 px-16 py-8 text-body ${
                i === active ? 'bg-orange/10 text-flame' : 'text-ink'
              }`}
            >
              <span className="truncate">{o.label}</span>
              {o.hint && <span className="shrink-0 text-caption text-muted">{o.hint}</span>}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
