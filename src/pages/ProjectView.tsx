import { useMemo, useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import attachIcon from '../assets/figma/icon-attach.svg'
import binocularsIcon from '../assets/figma/icon-binoculars.svg'
import sendIcon from '../assets/figma/icon-send.svg'
import sortIcon from '../assets/figma/icon-sort.svg'
import starFilledIcon from '../assets/figma/icon-star-filled.svg'
import starOutlineIcon from '../assets/figma/icon-star-outline.svg'
import backIcon from '../assets/figma/lg-back.svg'
import { dateNameSorts, matches, SearchToggle, sortBy, SortMenu } from '../components/ListControls'
import { ProjectMenu } from '../components/NotebookMenus'
import { LogRow, pinnedFirst } from '../components/NotebookItems'
import { Pager, paginate } from '../components/Pager'
import { AttachmentStatus, TutorModePicker } from '../components/TutorControls'
import { ErrorState, IconButton, LoadingState, SectionLabel } from '../components/ui'
import { useCreateLog, useLogs, useProjects, useUpdateProject } from '../data/queries'
import { tutorDraft, useTutorAttachment } from '../data/tutor'
import type { Log } from '../lib/database.types'
import { MAX_QUESTION, type TutorMode } from '../lib/tutorProtocol'

const LOGS_PER_PAGE = 5
const LOG_SORTS = dateNameSorts<Log>((l) => l.title)

/** Side cards beside Ask Risse (PROJECTS_1). Not wired to content yet. */
const SECTIONS = [
  { title: 'Design Notes', subtitle: 'Plans and Decisions' },
  { title: 'Tests & Results', subtitle: 'Experiments and Findings' },
]

/** PROJECTS_1 — one project: Ask Risse scoped to it, its notes, and its logs. */
export function ProjectView() {
  const { projectId = '' } = useParams()
  const navigate = useNavigate()
  const projects = useProjects()
  const logs = useLogs()
  const update = useUpdateProject()
  const [page, setPage] = useState(0)
  const [query, setQuery] = useState('')
  const [sort, setSort] = useState(LOG_SORTS[0].id)

  const project = projects.data?.find((p) => p.id === projectId)
  const projectLogs = useMemo(
    () =>
      pinnedFirst(
        sortBy(
          (logs.data ?? []).filter(
            (l) => l.project_id === projectId && !l.archived && matches(query, l.title, l.question),
          ),
          LOG_SORTS,
          sort,
        ),
      ),
    [logs.data, projectId, query, sort],
  )
  const view = paginate(projectLogs, page, LOGS_PER_PAGE)

  const back = (
    <IconButton
      icon={backIcon}
      label="Back to notebooks"
      onClick={() => navigate('/notebooks')}
      // Centred on the title: 62 + "Project" line (22) + 10 + half the title line (24) − half the button (24).
      className="absolute top-94 -left-22 rotate-90"
    />
  )

  if (projects.isPending || projects.error || !project) {
    return (
      <div className="relative min-h-full pt-150 pl-34">
        {back}
        {projects.isPending ? (
          <LoadingState />
        ) : projects.error ? (
          <ErrorState error={projects.error} onRetry={() => projects.refetch()} />
        ) : (
          <p className="text-body text-muted">
            This project doesn’t exist anymore.{' '}
            <Link to="/notebooks" className="text-orange hover:underline">
              Back to Notebooks
            </Link>
          </p>
        )}
      </div>
    )
  }

  return (
    // min-h-full so the page grows and <main> scrolls when there are many logs.
    <div className="relative min-h-full pb-60">
      {back}

      <header className="flex items-start justify-between pt-62 pr-8 pl-34">
        <div className="min-w-0">
          <p className="text-body leading-[1.2] font-bold text-orange">Project</p>
          <h1 className="mt-10 truncate text-[4.045rem] leading-[1.2] font-bold text-ink">{project.name}</h1>
        </div>
        <div className="mt-28 flex shrink-0 items-center gap-10">
          <SearchToggle
            icon={binocularsIcon}
            label="Search this project"
            placeholder="Search logs…"
            value={query}
            onChange={(v) => {
              setQuery(v)
              setPage(0)
            }}
          />
          <IconButton
            icon={project.featured ? starFilledIcon : starOutlineIcon}
            label={project.featured ? 'Remove from profile showcase' : 'Feature on profile'}
            aria-pressed={project.featured}
            disabled={update.isPending}
            onClick={() => update.mutate({ id: project.id, patch: { featured: !project.featured } })}
          />
          <SortMenu
            icon={sortIcon}
            options={LOG_SORTS}
            value={sort}
            onChange={(v) => {
              setSort(v)
              setPage(0)
            }}
          />
          <ProjectMenu project={project} className="relative" onDeleted={() => navigate('/notebooks')} />
        </div>
      </header>

      <div className="mt-40 flex gap-36 pr-8">
        <AskProject projectId={project.id} />
        <div className="flex w-440 shrink-0 flex-col gap-20">
          {SECTIONS.map((s) => (
            <div key={s.title} className="flex h-110 flex-col justify-center rounded-card border border-muted px-40">
              <p className="text-heading leading-[1.2] text-ink">{s.title}</p>
              <p className="mt-8 text-caption leading-[1.2] text-muted">{s.subtitle}</p>
            </div>
          ))}
        </div>
      </div>

      <section className="mt-52">
        <SectionLabel count={projectLogs.length}>Logs</SectionLabel>
        {logs.isPending ? (
          <LoadingState />
        ) : logs.error ? (
          <ErrorState error={logs.error} onRetry={() => logs.refetch()} />
        ) : query.trim() && projectLogs.length === 0 ? (
          <p className="mt-23 ml-28 text-body text-muted">No logs match “{query.trim()}”.</p>
        ) : projectLogs.length === 0 ? (
          <p className="mt-23 ml-28 text-body text-muted">No logs in this project yet. Ask Risse above to start one.</p>
        ) : (
          <>
            <ul className="mt-23 flex flex-col gap-2">
              {view.items.map((log) => (
                <LogRow key={log.id} log={log} />
              ))}
            </ul>
            <div className="mt-12 flex justify-end pr-8">
              <Pager label="Logs" page={view.current} pageCount={view.pageCount} onChange={setPage} />
            </div>
          </>
        )}
      </section>
    </div>
  )
}

/** The project's Ask Risse box opens a new conversation saved under the project. */
function AskProject({ projectId }: { projectId: string }) {
  const navigate = useNavigate()
  const [question, setQuestion] = useState('')
  const [notice, setNotice] = useState<string | null>(null)
  const [mode, setMode] = useState<TutorMode>('socratic')
  const attachment = useTutorAttachment()
  const fileRef = useRef<HTMLInputElement>(null)
  const createLog = useCreateLog()

  const submit = (e?: FormEvent) => {
    e?.preventDefault()
    const draft = tutorDraft(question, attachment.file)
    if (!draft || createLog.isPending || attachment.reading) return
    setNotice(null)
    createLog.mutate(
      { question: draft.question, projectId },
      {
        onSuccess: (log) => navigate(`/notebooks/logs/${log.id}`, { state: { draft, mode } }),
        onError: (err) => setNotice(`Couldn’t save: ${err.message}`),
      },
    )
  }

  return (
    <form
      onSubmit={submit}
      className="relative h-240 min-w-0 flex-1 rounded-panel border-[0.15rem] border-orange bg-linear-to-b from-paper from-[14.61%] to-[#fdebc7] focus-within:shadow-glow"
    >
      <label htmlFor="ask-project" className="sr-only">
        Ask Risse
      </label>
      <textarea
        id="ask-project"
        maxLength={MAX_QUESTION}
        value={question}
        onChange={(e) => setQuestion(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
            e.preventDefault()
            submit()
          }
        }}
        placeholder="Ask Risse"
        className="absolute inset-x-0 top-0 bottom-70 resize-none bg-transparent px-56 pt-34 text-body leading-[1.3] text-ink caret-orange outline-none placeholder:text-muted"
      />

      <p role="status" aria-live="polite" className="absolute right-32 bottom-65 left-56 text-caption text-flame">
        {attachment.error || notice}
      </p>
      <div className="absolute right-145 bottom-25 left-56 flex min-w-0 items-center gap-8">
        <TutorModePicker mode={mode} onChange={setMode} />
        <AttachmentStatus name={attachment.file?.name} onRemove={() => attachment.replace()} />
      </div>

      <input
        ref={fileRef}
        type="file"
        accept={attachment.accept}
        className="hidden"
        onChange={attachment.choose}
      />
      <IconButton
        icon={attachIcon}
        label="Attach file"
        onClick={() => fileRef.current?.click()}
        className="absolute right-90 bottom-14"
      />
      <IconButton
        icon={sendIcon}
        label="Send"
        type="submit"
        disabled={(!question.trim() && !attachment.file) || createLog.isPending || attachment.reading}
        className="absolute right-36 bottom-14 disabled:cursor-not-allowed disabled:opacity-40"
      />
    </form>
  )
}
