import { ChevronLeft, FolderPlus, NotebookPen } from 'lucide-react'
import { useCallback, useRef, useState, type FormEvent } from 'react'
import addIcon from '../assets/figma/icon-add.svg'
import { useCreateLog, useCreateProject, useProjects } from '../data/queries'
import { IconButton } from './ui'
import { useDismiss } from './useDismiss'

type Kind = 'log' | 'project'

/**
 * The Notebooks "+" button and its dropdown: pick New log or New project,
 * then name it in the same dropdown. Closes on Escape, a click outside,
 * or after creating.
 */
export function NewNotebookMenu({ className = '' }: { className?: string }) {
  const [open, setOpen] = useState(false)
  const [kind, setKind] = useState<Kind | null>(null)
  const [title, setTitle] = useState('')
  const [question, setQuestion] = useState('')
  const [projectId, setProjectId] = useState('')
  const ref = useRef<HTMLDivElement>(null)
  const projects = useProjects()
  const createLog = useCreateLog()
  const createProject = useCreateProject()

  const pending = createLog.isPending || createProject.isPending
  const error = kind === 'log' ? createLog.error : kind === 'project' ? createProject.error : null

  const close = useCallback(() => {
    setOpen(false)
    setKind(null)
    setTitle('')
    setQuestion('')
    setProjectId('')
    createLog.reset()
    createProject.reset()
    // reset() is stable; listing the mutation objects would re-create this every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  useDismiss(ref, open, close)

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!title.trim() || pending) return
    if (kind === 'log') createLog.mutate({ title, question, projectId: projectId || null }, { onSuccess: close })
    else createProject.mutate(title, { onSuccess: close })
  }

  const option =
    'flex h-48 w-full items-center gap-12 px-20 text-left text-body leading-[1.2] text-ink transition-colors hover:bg-chip/50'
  const field =
    'h-40 w-full rounded-thumb border border-muted bg-white px-12 text-body text-ink outline-none focus:border-orange'
  const labelCls = 'mb-5 block text-caption leading-[1.2] text-subtle'

  return (
    <div ref={ref} className={`relative ${className}`}>
      <IconButton
        icon={addIcon}
        size={49}
        label="Add log or project"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => (open ? close() : setOpen(true))}
      />

      {open && (
        <div className="absolute top-full right-0 z-30 mt-8 w-320 overflow-hidden rounded-control bg-paper shadow-card motion-safe:animate-[recall-pop_150ms_ease-out]">
          {kind === null ? (
            <div role="menu" aria-label="Add" className="py-6">
              <button type="button" role="menuitem" onClick={() => setKind('log')} className={option}>
                <NotebookPen className="size-18 text-orange" aria-hidden />
                New log
              </button>
              <button type="button" role="menuitem" onClick={() => setKind('project')} className={option}>
                <FolderPlus className="size-18 text-orange" aria-hidden />
                New project
              </button>
            </div>
          ) : (
            <form onSubmit={submit} className="px-18 pt-12 pb-16">
              <button
                type="button"
                onClick={() => setKind(null)}
                className="-ml-4 flex items-center gap-4 text-caption text-subtle hover:text-ink"
              >
                <ChevronLeft className="size-16" aria-hidden />
                {kind === 'log' ? 'New log' : 'New project'}
              </button>

              <div className="mt-12 flex flex-col gap-12">
                <label>
                  <span className={labelCls}>{kind === 'log' ? 'Log title' : 'Project name'}</span>
                  <input
                    autoFocus
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder={kind === 'log' ? 'e.g. Why is the sky blue?' : 'e.g. Science Fair 2026'}
                    maxLength={120}
                    className={field}
                  />
                </label>
                {kind === 'log' && (
                  <>
                    <label>
                      <span className={labelCls}>Question (optional)</span>
                      <input
                        value={question}
                        onChange={(e) => setQuestion(e.target.value)}
                        placeholder="What do you want to find out?"
                        className={field}
                      />
                    </label>
                    <label>
                      <span className={labelCls}>Project (optional)</span>
                      <select value={projectId} onChange={(e) => setProjectId(e.target.value)} className={field}>
                        <option value="">No project</option>
                        {(projects.data ?? []).map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name}
                          </option>
                        ))}
                      </select>
                    </label>
                  </>
                )}
              </div>

              {error && (
                <p role="alert" className="mt-10 text-caption text-flame">
                  {error.message}
                </p>
              )}

              <button
                type="submit"
                disabled={!title.trim() || pending}
                className="mt-16 h-35 w-full rounded-full bg-orange text-body leading-[1.2] text-paper transition-colors hover:bg-flame disabled:opacity-50"
              >
                {pending ? 'Adding…' : 'Add'}
              </button>
            </form>
          )}
        </div>
      )}
    </div>
  )
}
