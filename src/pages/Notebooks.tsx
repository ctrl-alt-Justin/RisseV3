import { useMemo } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import addIcon from '../assets/figma/icon-add.svg'
import binocularsIcon from '../assets/figma/icon-binoculars.svg'
import kebabIcon from '../assets/figma/icon-kebab.svg'
import sortIcon from '../assets/figma/icon-sort.svg'
import {
  EmptyState,
  ErrorState,
  IconButton,
  LoadingState,
  OutlineButton,
  PageHeader,
  PillButton,
  SectionLabel,
} from '../components/ui'
import { useLoadDemoData, useLogs, useProjects } from '../data/queries'
import type { Log, Project } from '../lib/database.types'
import { formatDay } from '../lib/format'

function LogRow({ log }: { log: Log }) {
  return (
    <li className="group relative h-92 shrink-0">
      <a
        href={`#log-${log.id}`}
        className="absolute inset-0 rounded-card transition-colors group-hover:bg-chip/50 focus-visible:outline-2 focus-visible:outline-orange"
      >
        <span className="sr-only">{log.title}</span>
      </a>
      <div className="pointer-events-none relative flex h-full items-start pt-21 pr-92 pl-28">
        <div className="min-w-0 flex-1">
          <p className="truncate text-heading leading-[1.2] text-ink">{log.title}</p>
          <p className="mt-10 truncate text-caption leading-[1.2] text-muted">{log.question}</p>
        </div>
        <time dateTime={log.created_at} className="ml-40 pt-4 text-body leading-[1.2] whitespace-nowrap text-muted">
          {formatDay(log.created_at)}
        </time>
      </div>
      <IconButton icon={kebabIcon} label={`More options for ${log.title}`} className="absolute top-9 right-16" />
    </li>
  )
}

function ProjectCard({ project, logCount }: { project: Project; logCount: number }) {
  return (
    <a
      href={`#project-${project.id}`}
      className="relative flex h-162 flex-col justify-between rounded-card border border-muted px-30 pt-37 pb-30 transition-[border-color,box-shadow] hover:border-orange hover:shadow-glow focus-visible:outline-2 focus-visible:outline-orange"
    >
      <span className="truncate text-heading leading-[1.2] text-ink">{project.name}</span>
      <span className="flex items-baseline justify-between text-body leading-[1.2] text-muted">
        <span>{formatDay(project.created_at)}</span>
        <span>
          {logCount} {logCount === 1 ? 'Log' : 'Logs'}
        </span>
      </span>
    </a>
  )
}

export function Notebooks() {
  const navigate = useNavigate()
  const logs = useLogs()
  const projects = useProjects()
  const demo = useLoadDemoData()

  const logCounts = useMemo(() => {
    const counts = new Map<string, number>()
    for (const l of logs.data ?? []) if (l.project_id) counts.set(l.project_id, (counts.get(l.project_id) ?? 0) + 1)
    return counts
  }, [logs.data])

  const loading = logs.isPending || projects.isPending
  const isEmpty = !loading && !logs.error && !projects.error && !logs.data?.length && !projects.data?.length

  return (
    <div className="flex h-full flex-col">
      <PageHeader
        title="Notebooks"
        actions={
          <>
            <IconButton icon={binocularsIcon} label="Search notebooks" />
            <IconButton icon={sortIcon} label="Sort" />
            <OutlineButton className="ml-9 w-115">Select</OutlineButton>
            <IconButton
              icon={addIcon}
              size={49}
              label="New log"
              onClick={() => navigate('/notebooks/ask')}
              className="mr-8 ml-10"
            />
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
            <SectionLabel count={logs.data?.length}>Logs</SectionLabel>
            {logs.isPending ? (
              <LoadingState />
            ) : logs.error ? (
              <ErrorState error={logs.error} onRetry={() => logs.refetch()} />
            ) : logs.data.length === 0 ? (
              <p className="mt-23 ml-28 text-body text-muted">
                No logs yet.{' '}
                <Link to="/notebooks/ask" className="text-orange hover:underline">
                  Ask Risse
                </Link>{' '}
                to start one.
              </p>
            ) : (
              <ul className="mt-23 flex h-399 flex-col gap-2 overflow-y-auto pb-20">
                {logs.data.map((log) => (
                  <LogRow key={log.id} log={log} />
                ))}
              </ul>
            )}
          </section>

          <section className="mt-24">
            <SectionLabel count={projects.data?.length}>Projects</SectionLabel>
            {projects.isPending ? (
              <LoadingState />
            ) : projects.error ? (
              <ErrorState error={projects.error} onRetry={() => projects.refetch()} />
            ) : projects.data.length === 0 ? (
              <p className="mt-23 ml-28 text-body text-muted">No projects yet.</p>
            ) : (
              <div className="mt-23 grid grid-cols-3 gap-x-37 gap-y-26">
                {projects.data.map((p) => (
                  <ProjectCard key={p.id} project={p} logCount={logCounts.get(p.id) ?? 0} />
                ))}
              </div>
            )}
          </section>
        </>
      )}
    </div>
  )
}
