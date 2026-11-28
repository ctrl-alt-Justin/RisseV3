import { Pin } from 'lucide-react'
import { Link } from 'react-router-dom'
import type { Log, Project } from '../lib/database.types'
import { formatDay } from '../lib/format'
import { LogMenu, ProjectMenu } from './NotebookMenus'

/** Pinned items first; otherwise keeps the incoming (newest-first) order. */
export function pinnedFirst<T extends { pinned: boolean }>(items: T[]) {
  return [...items].sort((a, b) => Number(b.pinned) - Number(a.pinned))
}

const pinMark = <Pin className="size-18 shrink-0 fill-orange text-orange" aria-label="Pinned" />

/** One log in a list: title, question, date, and its kebab menu. */
export function LogRow({ log }: { log: Log }) {
  return (
    <li className="group relative h-92 shrink-0">
      <Link
        to={`/notebooks/logs/${log.id}`}
        className="absolute inset-0 rounded-card transition-colors group-hover:bg-chip/50 focus-visible:outline-2 focus-visible:outline-orange"
      >
        <span className="sr-only">{log.title}</span>
      </Link>
      <div className="pointer-events-none relative flex h-full items-start pt-21 pr-92 pl-28">
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-10 text-heading leading-[1.2] text-ink">
            {log.pinned && pinMark}
            <span className="truncate">{log.title}</span>
          </p>
          <p className="mt-10 truncate text-caption leading-[1.2] text-muted">{log.question}</p>
        </div>
        <time dateTime={log.created_at} className="ml-40 pt-4 text-body leading-[1.2] whitespace-nowrap text-muted">
          {formatDay(log.created_at)}
        </time>
      </div>
      <LogMenu log={log} className="absolute top-9 right-16" />
    </li>
  )
}

/** A project card in the Notebooks grid; the whole card opens the project. */
export function ProjectCard({ project, logCount }: { project: Project; logCount: number }) {
  return (
    <div className="group relative h-162 rounded-card border border-muted transition-[border-color,box-shadow] hover:border-orange hover:shadow-glow">
      <Link
        to={`/notebooks/projects/${project.id}`}
        className="absolute inset-0 rounded-card focus-visible:outline-2 focus-visible:outline-orange"
      >
        <span className="sr-only">Open {project.name}</span>
      </Link>
      <div className="pointer-events-none relative flex h-full flex-col justify-between p-30 pr-70">
        <span className="flex items-center gap-10 text-heading leading-[1.2] text-ink">
          {project.pinned && pinMark}
          <span className="truncate">{project.name}</span>
        </span>
        <span className="-mr-40 flex items-baseline justify-between text-body leading-[1.2] text-muted">
          <span>{formatDay(project.created_at)}</span>
          <span>
            {logCount} {logCount === 1 ? 'Log' : 'Logs'}
          </span>
        </span>
      </div>
      <ProjectMenu project={project} className="absolute top-18 right-14" />
    </div>
  )
}
