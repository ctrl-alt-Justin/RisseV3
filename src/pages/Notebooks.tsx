import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import binocularsIcon from '../assets/figma/icon-binoculars.svg'
import sortIcon from '../assets/figma/icon-sort.svg'
import { dateNameSorts, matches, SearchToggle, sortBy, SortMenu } from '../components/ListControls'
import { NewNotebookMenu } from '../components/NewNotebookMenu'
import { LogRow, ProjectCard, pinnedFirst } from '../components/NotebookItems'
import { Pager, paginate } from '../components/Pager'
import {
  EmptyState,
  ErrorState,
  LoadingState,
  OutlineButton,
  PageHeader,
  PillButton,
  SectionLabel,
} from '../components/ui'
import { useLoadDemoData, useLogs, useProjects } from '../data/queries'
import type { Log, Project } from '../lib/database.types'

const LOGS_PER_PAGE = 5
const PROJECTS_PER_PAGE = 6 // 3 columns × 2 rows
const LOG_SORTS = dateNameSorts<Log>((l) => l.title)
const PROJECT_SORTS = dateNameSorts<Project>((p) => p.name)

/** "Archived (n)" / "Back to …" link beside a section label; hidden when there's nothing archived. */
function ArchiveToggle({
  showing,
  count,
  noun,
  onToggle,
}: {
  showing: boolean
  count: number
  noun: string
  onToggle: () => void
}) {
  if (!showing && count === 0) return null
  return (
    <button type="button" onClick={onToggle} className="text-caption text-muted hover:text-ink">
      {showing ? `Back to ${noun}` : `Archived (${count})`}
    </button>
  )
}

export function Notebooks() {
  const navigate = useNavigate()
  const logs = useLogs()
  const projects = useProjects()
  const demo = useLoadDemoData()
  const [showArchivedLogs, setShowArchivedLogs] = useState(false)
  const [showArchivedProjects, setShowArchivedProjects] = useState(false)
  const [logPage, setLogPage] = useState(0)
  const [projectPage, setProjectPage] = useState(0)
  const [query, setQuery] = useState('')
  const [sort, setSort] = useState(LOG_SORTS[0].id)
  // A new search or order starts both lists from page 1.
  const resetPages = () => {
    setLogPage(0)
    setProjectPage(0)
  }

  // Search, then sort, then pinned first; archived items live in their own view.
  const visibleLogs = useMemo(
    () =>
      pinnedFirst(
        sortBy(
          (logs.data ?? []).filter((l) => l.archived === showArchivedLogs && matches(query, l.title, l.question)),
          LOG_SORTS,
          sort,
        ),
      ),
    [logs.data, showArchivedLogs, query, sort],
  )
  const visibleProjects = useMemo(
    () =>
      pinnedFirst(
        sortBy(
          (projects.data ?? []).filter((p) => p.archived === showArchivedProjects && matches(query, p.name, p.description)),
          PROJECT_SORTS,
          sort,
        ),
      ),
    [projects.data, showArchivedProjects, query, sort],
  )
  const archivedLogs = logs.data?.filter((l) => l.archived).length ?? 0
  const archivedProjects = projects.data?.filter((p) => p.archived).length ?? 0

  const logView = paginate(visibleLogs, logPage, LOGS_PER_PAGE)
  const projectView = paginate(visibleProjects, projectPage, PROJECTS_PER_PAGE)

  // Active (non-archived) logs per project, for the cards.
  const logCounts = useMemo(() => {
    const counts = new Map<string, number>()
    for (const l of logs.data ?? [])
      if (l.project_id && !l.archived) counts.set(l.project_id, (counts.get(l.project_id) ?? 0) + 1)
    return counts
  }, [logs.data])

  const loading = logs.isPending || projects.isPending
  const isEmpty = !loading && !logs.error && !projects.error && !logs.data?.length && !projects.data?.length

  return (
    // min-h-full, not h-full: the page grows past the viewport and <main> scrolls.
    <div className="flex min-h-full flex-col pb-60">
      <PageHeader
        title="Notebooks"
        actions={
          <>
            <SearchToggle
              icon={binocularsIcon}
              label="Search notebooks"
              placeholder="Search logs and projects…"
              value={query}
              onChange={(v) => {
                setQuery(v)
                resetPages()
              }}
            />
            <SortMenu
              icon={sortIcon}
              options={LOG_SORTS}
              value={sort}
              onChange={(v) => {
                setSort(v)
                resetPages()
              }}
            />
            <OutlineButton className="ml-9 w-115">Select</OutlineButton>
            <NewNotebookMenu className="mr-8 ml-10" />
          </>
        }
      />

      {isEmpty ? (
        <div className="mt-24">
          <EmptyState title="Your notebooks are empty">
            <p className="text-body text-subtle">Ask Risse a question to start your first log.</p>
            <div className="flex items-center gap-16">
              <PillButton onClick={() => navigate('/notebooks/ask')}>Ask Risse</PillButton>
              <button
                type="button"
                disabled={demo.isPending}
                onClick={() => demo.mutate()}
                className="text-body text-orange underline-offset-4 hover:underline disabled:opacity-60"
              >
                {demo.isPending ? 'Loading sample data…' : 'Or load sample data'}
              </button>
            </div>
            {demo.error && <ErrorState error={demo.error} />}
          </EmptyState>
        </div>
      ) : (
        <>
          <section className="mt-2">
            <div className="flex items-baseline justify-between pr-24">
              <SectionLabel count={visibleLogs.length}>{showArchivedLogs ? 'Archived logs' : 'Logs'}</SectionLabel>
              <ArchiveToggle
                showing={showArchivedLogs}
                count={archivedLogs}
                noun="logs"
                onToggle={() => {
                  setShowArchivedLogs((v) => !v)
                  setLogPage(0)
                }}
              />
            </div>
            {logs.isPending ? (
              <LoadingState />
            ) : logs.error ? (
              <ErrorState error={logs.error} onRetry={() => logs.refetch()} />
            ) : showArchivedLogs && visibleLogs.length === 0 ? (
              <p className="mt-23 ml-28 text-body text-muted">No archived logs.</p>
            ) : query.trim() && visibleLogs.length === 0 ? (
              <p className="mt-23 ml-28 text-body text-muted">No logs match “{query.trim()}”.</p>
            ) : visibleLogs.length === 0 ? (
              <p className="mt-23 ml-28 text-body text-muted">
                No logs yet.{' '}
                <Link to="/notebooks/ask" className="text-orange hover:underline">
                  Ask Risse
                </Link>{' '}
                to start one.
              </p>
            ) : (
              <>
                {/* Fixed height for 5 rows so the Projects section doesn't jump between pages. */}
                <ul className="mt-23 flex h-468 flex-col gap-2">
                  {logView.items.map((log) => (
                    <LogRow key={log.id} log={log} />
                  ))}
                </ul>
                <div className="mt-12 flex justify-end pr-8">
                  <Pager label="Logs" page={logView.current} pageCount={logView.pageCount} onChange={setLogPage} />
                </div>
              </>
            )}
          </section>

          <section className="mt-24">
            <div className="flex items-baseline justify-between pr-24">
              <SectionLabel count={visibleProjects.length}>
                {showArchivedProjects ? 'Archived projects' : 'Projects'}
              </SectionLabel>
              <ArchiveToggle
                showing={showArchivedProjects}
                count={archivedProjects}
                noun="projects"
                onToggle={() => {
                  setShowArchivedProjects((v) => !v)
                  setProjectPage(0)
                }}
              />
            </div>
            {projects.isPending ? (
              <LoadingState />
            ) : projects.error ? (
              <ErrorState error={projects.error} onRetry={() => projects.refetch()} />
            ) : visibleProjects.length === 0 ? (
              <p className="mt-23 ml-28 text-body text-muted">
                {query.trim()
                  ? `No projects match “${query.trim()}”.`
                  : showArchivedProjects
                    ? 'No archived projects.'
                    : 'No projects yet.'}
              </p>
            ) : (
              <>
                <div className="mt-23 grid grid-cols-3 gap-x-37 gap-y-26">
                  {projectView.items.map((p) => (
                    <ProjectCard key={p.id} project={p} logCount={logCounts.get(p.id) ?? 0} />
                  ))}
                </div>
                <div className="mt-16 flex justify-end pr-8">
                  <Pager
                    label="Projects"
                    page={projectView.current}
                    pageCount={projectView.pageCount}
                    onChange={setProjectPage}
                  />
                </div>
              </>
            )}
          </section>
        </>
      )}
    </div>
  )
}
