import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import addIcon from '../../assets/figma/icon-add.svg'
import {
  EmptyState,
  ErrorState,
  IconButton,
  LevelTag,
  LoadingState,
  PageHeader,
  PillButton,
  SectionLabel,
} from '../../components/ui'
import { useCreateModule, useLibrary } from '../../data/mentor'
import { StatusChip } from '../../components/mentor/StatusChip'
import type { Module, ModuleStatus } from '../../lib/database.types'
import { formatDay } from '../../lib/format'

type Filter = 'all' | ModuleStatus

function LibraryRow({ module }: { module: Module }) {
  return (
    <li>
      <Link
        to={`/library/${module.id}`}
        className="group flex min-h-120 items-center rounded-card border border-muted py-19 pr-39 pl-22 transition-[border-color,box-shadow] hover:border-orange hover:shadow-glow-strong focus-visible:outline-2 focus-visible:outline-orange"
      >
        <div className="h-84 w-248 shrink-0 rounded-thumb bg-placeholder" aria-hidden />
        <div className="ml-36 min-w-0 flex-1">
          <div className="flex items-center gap-14">
            <h3 className="truncate text-heading leading-[1.2] text-ink">{module.title}</h3>
            <StatusChip status={module.status} />
          </div>
          <div className="mt-8 flex items-center gap-14">
            <LevelTag level={module.level} />
            <span className="text-caption text-ink">
              {module.step_count} {module.step_count === 1 ? 'Lesson' : 'Lessons'}
            </span>
            <span className="text-caption text-muted">Edited {formatDay(module.updated_at)}</span>
          </div>
        </div>
        <span className="ml-24 rounded-full bg-orange px-20 py-6 text-body text-paper transition-colors group-hover:bg-flame">
          Edit
        </span>
      </Link>
    </li>
  )
}

export function Library() {
  const navigate = useNavigate()
  const library = useLibrary()
  const create = useCreateModule()
  const [filter, setFilter] = useState<Filter>('all')

  const newModule = () => create.mutate(undefined, { onSuccess: (m) => navigate(`/library/${m.id}`) })
  const shown = (library.data ?? []).filter((m) => filter === 'all' || m.status === filter)

  return (
    <div className="flex h-full flex-col">
      <PageHeader
        title="Library"
        actions={
          <IconButton
            icon={addIcon}
            size={49}
            label="New module"
            disabled={create.isPending}
            onClick={newModule}
            className="mr-8"
          />
        }
      />

      <div className="flex items-center justify-between">
        <SectionLabel count={library.data?.length}>Your modules</SectionLabel>
        <div role="tablist" aria-label="Filter modules" className="mr-8 flex rounded-full bg-chip/70 p-4">
          {(['all', 'draft', 'published'] as const).map((f) => (
            <button
              key={f}
              role="tab"
              aria-selected={filter === f}
              onClick={() => setFilter(f)}
              className={`h-36 rounded-full px-18 text-caption capitalize transition-colors ${
                filter === f ? 'bg-white text-ink shadow-card' : 'text-subtle hover:text-ink'
              }`}
            >
              {f === 'all' ? 'All' : f === 'draft' ? 'Drafts' : 'Published'}
            </button>
          ))}
        </div>
      </div>
      {create.error && <ErrorState error={create.error} />}

      {library.isPending ? (
        <LoadingState />
      ) : library.error ? (
        <ErrorState error={library.error} onRetry={() => library.refetch()} />
      ) : library.data.length === 0 ? (
        <div className="mt-23">
          <EmptyState title="Your library is empty">
            <p className="text-body text-subtle">
              Create a module, write its lessons, connect them with prerequisites, then publish and assign it to a class.
            </p>
            <PillButton onClick={newModule} disabled={create.isPending}>
              {create.isPending ? 'Creating…' : 'New module'}
            </PillButton>
          </EmptyState>
        </div>
      ) : (
        <ul className="-mx-14 mt-17 mb-60 flex min-h-0 flex-1 flex-col gap-25 overflow-y-auto px-14 pt-10 pb-15">
          {shown.map((m) => (
            <LibraryRow key={m.id} module={m} />
          ))}
          {shown.length === 0 && (
            <li className="py-40 text-center text-body text-muted">No {filter === 'draft' ? 'drafts' : 'published modules'}.</li>
          )}
        </ul>
      )}
    </div>
  )
}
