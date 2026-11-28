import { Archive, ArchiveRestore, FolderInput, Pencil, Pin, PinOff, Trash2 } from 'lucide-react'
import { useCallback, useRef, useState } from 'react'
import kebabIcon from '../assets/figma/icon-kebab.svg'
import { useDeleteLog, useDeleteProject, useProjects, useUpdateLog, useUpdateProject } from '../data/queries'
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
  onRename,
  move,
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
  onRename: (name: string, done: () => void) => void
  move?: { projectId: string | null; change: (projectId: string | null, done: () => void) => void }
  onDelete: (done: () => void) => void
  busy: boolean
  error: Error | null
  className?: string
}) {
  const [open, setOpen] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const [editing, setEditing] = useState<'name' | 'project' | null>(null)
  const [value, setValue] = useState('')
  const ref = useRef<HTMLDivElement>(null)

  const close = useCallback(() => {
    setOpen(false)
    setConfirming(false)
    setEditing(null)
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
          ) : editing === 'name' ? (
            <form className="px-16 py-8" onSubmit={(event) => {
              event.preventDefault()
              if (value.trim() && !busy) onRename(value.trim(), close)
            }}>
              <input autoFocus aria-label="New title" value={value} maxLength={160}
                onChange={(event) => setValue(event.target.value)}
                className="w-full rounded-thumb border border-muted bg-white px-10 py-6 text-caption text-ink" />
              <button type="submit" disabled={!value.trim() || busy} className="mt-8 text-caption text-flame underline disabled:opacity-50">
                Save name
              </button>
            </form>
          ) : editing === 'project' && move ? (
            <MoveLogForm projectId={move.projectId} busy={busy} onMove={(id) => move.change(id, close)} />
          ) : (
            <>
              <button type="button" role="menuitem" disabled={busy} className={`${item} text-ink`}
                onClick={() => { setValue(name); setEditing('name') }}>
                <Pencil className="size-18" aria-hidden /> Rename
              </button>
              {move && <button type="button" role="menuitem" disabled={busy} className={`${item} text-ink`}
                onClick={() => setEditing('project')}>
                <FolderInput className="size-18" aria-hidden /> Move to project
              </button>}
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

function MoveLogForm({ projectId, busy, onMove }: {
  projectId: string | null
  busy: boolean
  onMove: (id: string | null) => void
}) {
  const projects = useProjects()
  const [selected, setSelected] = useState(projectId ?? '')
  return (
    <form className="px-16 py-8" onSubmit={(event) => {
      event.preventDefault()
      if (!busy && !projects.isPending && !projects.error && selected !== (projectId ?? '')) onMove(selected || null)
    }}>
      <select aria-label="Destination project" value={selected} onChange={(event) => setSelected(event.target.value)}
        disabled={projects.isPending || Boolean(projects.error)}
        className="w-full rounded-thumb border border-muted bg-white px-8 py-6 text-caption text-ink">
        <option value="">No project</option>
        {projects.data?.filter((project) => !project.archived || project.id === projectId).map((project) => (
          <option value={project.id} key={project.id}>{project.name}</option>
        ))}
      </select>
      {projects.error && <p role="alert" className="mt-6 text-tiny text-flame">Couldn’t load projects.</p>}
      <button type="submit" disabled={busy || projects.isPending || Boolean(projects.error) || selected === (projectId ?? '')}
        className="mt-8 text-caption text-flame underline disabled:opacity-50">Move log</button>
    </form>
  )
}

export function LogMenu({ log, className, onDeleted }: { log: Log; className?: string; onDeleted?: () => void }) {
  const update = useUpdateLog()
  const remove = useDeleteLog()
  return (
    <PinArchiveMenu
      name={log.title}
      pinned={log.pinned}
      archived={log.archived}
      deleteNote="This can't be undone."
      onUpdate={(patch, done) => update.mutate({ id: log.id, patch }, { onSuccess: done })}
      onRename={(title, done) => update.mutate({ id: log.id, patch: { title } }, { onSuccess: done })}
      move={{ projectId: log.project_id, change: (project_id, done) =>
        update.mutate({ id: log.id, patch: { project_id } }, { onSuccess: done }) }}
      onDelete={(done) => remove.mutate(log.id, { onSuccess: () => {
        done()
        onDeleted?.()
      } })}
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
      onRename={(name, done) => update.mutate({ id: project.id, patch: { name } }, { onSuccess: done })}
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
