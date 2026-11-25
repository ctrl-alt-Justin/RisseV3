import { useEffect, useRef, useState, type FormEvent } from 'react'
import caretIcon from '../assets/figma/icon-caret-down.svg'
import { useCreateProject, useProjects } from '../data/queries'

/**
 * The "Project" pill in Ask Risse: a dropdown of the student's projects, with
 * "Create new" at the top. The caret points up while the list is open.
 * Closes on Escape, a pick, or a click outside.
 */
export function ProjectPicker({ value, onChange }: { value: string; onChange: (id: string) => void }) {
  const projects = useProjects()
  const create = useCreateProject()
  const [open, setOpen] = useState(false)
  const [creating, setCreating] = useState(false)
  const [name, setName] = useState('')
  const ref = useRef<HTMLDivElement>(null)
  const selected = projects.data?.find((p) => p.id === value)

  const close = () => {
    setOpen(false)
    setCreating(false)
    setName('')
  }

  useEffect(() => {
    if (!open) return
    const onDown = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) close()
    }
    window.addEventListener('pointerdown', onDown)
    return () => window.removeEventListener('pointerdown', onDown)
  }, [open])

  const pick = (id: string) => {
    onChange(id)
    close()
  }

  const submit = (e: FormEvent) => {
    e.preventDefault()
    e.stopPropagation()
    if (!name.trim() || create.isPending) return
    create.mutate(name, { onSuccess: (p) => pick(p.id) })
  }

  // Rows line up with the pill's text (pl-26).
  const item = 'flex h-44 w-full items-center px-26 text-left text-body leading-[1.2] transition-colors'

  return (
    <div
      ref={ref}
      className="relative"
      onKeyDown={(e) => {
        if (e.key === 'Escape' && open) {
          e.stopPropagation()
          close()
        }
      }}
    >
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => (open ? close() : setOpen(true))}
        className={`flex h-35 w-280 items-center justify-between gap-12 rounded-full border border-orange pr-22 pl-26 text-body leading-[1.2] text-orange transition-colors ${
          open ? 'bg-white' : 'hover:bg-orange/10'
        }`}
      >
        <span className="truncate">{selected?.name ?? 'Project'}</span>
        <img
          src={caretIcon}
          alt=""
          className={`h-7 w-13 shrink-0 transition-transform duration-200 ${open ? 'rotate-180' : ''}`}
        />
      </button>

      {open && (
        <div
          role="listbox"
          aria-label="Project"
          className="absolute top-full right-0 left-0 z-30 mt-4 max-h-320 overflow-y-auto rounded-control bg-paper py-6 shadow-card"
        >
          {/* Create new — always first */}
          {creating ? (
            // A <div>, not a nested <form>: this sits inside the Ask Risse form.
            <div className="flex items-center gap-8 px-14 py-4">
              <input
                autoFocus
                value={name}
                onChange={(e) => setName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') submit(e)
                }}
                placeholder="New project name"
                aria-label="New project name"
                className="h-36 min-w-0 flex-1 rounded-thumb border border-muted bg-white px-10 text-body text-ink outline-none focus:border-orange"
              />
              <button
                type="button"
                onClick={submit}
                disabled={!name.trim() || create.isPending}
                className="h-36 rounded-full bg-orange px-14 text-caption text-paper hover:bg-flame disabled:opacity-50"
              >
                {create.isPending ? '…' : 'Add'}
              </button>
            </div>
          ) : (
            <button type="button" onClick={() => setCreating(true)} className={`${item} text-muted hover:bg-chip/50 hover:text-ink`}>
              Create New
            </button>
          )}
          {create.error && <p className="px-26 pb-6 text-caption text-flame">{create.error.message}</p>}

          {/* Picking the selected project again clears it. */}
          {(projects.data ?? []).map((p) => (
            <button
              key={p.id}
              type="button"
              role="option"
              aria-selected={p.id === value}
              onClick={() => pick(p.id === value ? '' : p.id)}
              className={`${item} hover:bg-chip/50 ${p.id === value ? 'font-bold text-orange' : 'text-ink'}`}
            >
              <span className="min-w-0 truncate">{p.name}</span>
            </button>
          ))}
          {projects.isPending && <p className="px-26 py-8 text-caption text-subtle">Loading…</p>}
        </div>
      )}
    </div>
  )
}
