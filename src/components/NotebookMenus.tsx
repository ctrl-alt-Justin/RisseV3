import { Archive, ArchiveRestore, Pin, PinOff, Trash2 } from 'lucide-react'
import { useCallback, useRef, useState } from 'react'
import kebabIcon from '../assets/figma/icon-kebab.svg'
import { useDeleteLog, useDeleteProject, useUpdateLog, useUpdateProject } from '../data/queries'
import type { Log, Project } from '../lib/database.types'
import { IconButton } from './ui'
import { useDismiss } from './useDismiss'

type Patch = { pinned?: boolean; archived?: boolean }

/**
 * Kebab menu shared by logs and projects: Pin / Archive / Delete
 * (delete asks to confirm first). Archiving also unpins.
 */
function PinArchiveMenu({
  name,
  pinned,
  archived,
  deleteNote,
  onUpdate,
  onDelete,
  busy,
  error,
  className = '',
}: {
  name: string
  pinned: boolean
  archived: boolean
  deleteNote: string
  onUpdate: (patch: Patch, done: () => void) => void
  onDelete: (done: () => void) => void
  busy: boolean
  error: Error | null
  className?: string
}) {
  const [open, setOpen] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  const close = useCallback(() => {
    setOpen(false)
    setConfirming(false)
  }, [])
  useDismiss(ref, open, close)

  const item =
    'flex h-42 w-full items-center gap-12 px-18 text-left text-body leading-[1.2] transition-colors hover:bg-chip/50 disabled:opacity-50'

  return (
    <div ref={ref} className={className}>
      <IconButton
        icon={kebabIcon}
        label={`More options for ${name}`}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => (open ? close() : setOpen(true))}
      />

      {open && (
        <div
          role="menu"
          aria-label={`Options for ${name}`}
          className="absolute top-full right-0 z-30 mt-4 w-220 overflow-hidden rounded-control bg-paper py-6 shadow-card motion-safe:animate-[recall-pop_150ms_ease-out]"
        >
          {confirming ? (
            <div className="px-18 py-8">
              <p className="text-body leading-[1.3] text-ink">Delete “{name}”?</p>
              <p className="mt-4 text-caption leading-[1.3] text-subtle">{deleteNote}</p>
              <div className="mt-12 flex gap-8">
                <button
                  type="button"
                  onClick={() => setConfirming(false)}
                  className="h-32 flex-1 rounded-full border border-muted text-caption text-ink hover:bg-chip/60"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => onDelete(close)}
                  className="h-32 flex-1 rounded-full bg-flame text-caption text-paper hover:brightness-95 disabled:opacity-50"
                >
                  {busy ? '…' : 'Delete'}
                </button>
              </div>
            </div>
          ) : (
            <>
              <button
                type="button"
                role="menuitem"
                disabled={busy}
                onClick={() => onUpdate({ pinned: !pinned }, close)}
                className={`${item} text-ink`}
              >
                {pinned ? <PinOff className="size-18" aria-hidden /> : <Pin className="size-18" aria-hidden />}
                {pinned ? 'Unpin' : 'Pin'}
              </button>
              <button
                type="button"
                role="menuitem"
                disabled={busy}
                onClick={() => onUpdate(archived ? { archived: false } : { archived: true, pinned: false }, close)}
                className={`${item} text-ink`}
              >
                {archived ? (
                  <ArchiveRestore className="size-18" aria-hidden />
                ) : (
                  <Archive className="size-18" aria-hidden />
                )}
                {archived ? 'Unarchive' : 'Archive'}
              </button>
              <button
                type="button"
                role="menuitem"
                disabled={busy}
                onClick={() => setConfirming(true)}
                className={`${item} text-flame`}
              >
                <Trash2 className="size-18" aria-hidden />
                Delete
              </button>
            </>
          )}
          {error && <p className="px-18 pt-4 pb-6 text-caption text-flame">{error.message}</p>}
        </div>
      )}
    </div>
  )
}

export function LogMenu({ log, className }: { log: Log; className?: string }) {
  const update = useUpdateLog()
  const remove = useDeleteLog()
  return (
    <PinArchiveMenu
      name={log.title}
      pinned={log.pinned}
      archived={log.archived}
      deleteNote="This can't be undone."
      onUpdate={(patch, done) => update.mutate({ id: log.id, patch }, { onSuccess: done })}
      onDelete={(done) => remove.mutate(log.id, { onSuccess: done })}
      busy={update.isPending || remove.isPending}
      error={update.error ?? remove.error}
      className={className}
    />
  )
}

export function ProjectMenu({
  project,
  className,
  onDeleted,
}: {
  project: Project
  className?: string
  /** Called after a successful delete, e.g. to leave the project's page. */
  onDeleted?: () => void
}) {
  const update = useUpdateProject()
  const remove = useDeleteProject()
  return (
    <PinArchiveMenu
      name={project.name}
      pinned={project.pinned}
      archived={project.archived}
      deleteNote="Its logs are kept in Notebooks. This can't be undone."
      onUpdate={(patch, done) => update.mutate({ id: project.id, patch }, { onSuccess: done })}
      onDelete={(done) =>
        remove.mutate(project.id, {
          onSuccess: () => {
            done()
            onDeleted?.()
          },
        })
      }
      busy={update.isPending || remove.isPending}
      error={update.error ?? remove.error}
      className={className}
    />
  )
}
