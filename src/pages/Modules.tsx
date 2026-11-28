import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import chevronIcon from '../assets/figma/icon-chevron-down.svg'
import filterIcon from '../assets/figma/icon-filter.svg'
import starDarkIcon from '../assets/figma/icon-star-dark.svg'
import starFilledIcon from '../assets/figma/icon-star-filled.svg'
import starOutlineIcon from '../assets/figma/icon-star-outline.svg'
import binocularsIcon from '../assets/figma/md-binoculars.svg'
import sortIcon from '../assets/figma/md-sort.svg'
import { EnrolledCarousel } from '../components/EnrolledCarousel'
import { ScribbyDoLink } from '../components/ScribbyDoLink'
import { useOptionalScribbySplit } from '../components/scribbySplit'
import { moduleDetailQuery } from '../data/learn'
import { usePrefetch } from '../lib/usePrefetch'
import { FilterMenu, matches, SearchToggle, sortBy, SortMenu, type SortOption } from '../components/ListControls'
import {
  ErrorState,
  IconButton,
  LevelTag,
  LoadingState,
  OutlineButton,
  PageHeader,
  PillButton,
  SectionLabel,
} from '../components/ui'
import {
  useBadges,
  useEnroll,
  useEnrollments,
  useFavorites,
  useModules,
  useToggleFavorite,
} from '../data/queries'
import type { Module } from '../lib/database.types'

const LEVEL_ORDER: Record<Module['level'], number> = { Beginner: 0, Intermediate: 1, Advanced: 2 }

const MODULE_SORTS: SortOption<Module>[] = [
  { id: 'default', label: 'Recommended', compare: (a, b) => a.sort_order - b.sort_order },
  { id: 'az', label: 'Title A–Z', compare: (a, b) => a.title.localeCompare(b.title) },
  { id: 'za', label: 'Title Z–A', compare: (a, b) => b.title.localeCompare(a.title) },
  { id: 'easy', label: 'Beginner first', compare: (a, b) => LEVEL_ORDER[a.level] - LEVEL_ORDER[b.level] },
  { id: 'hard', label: 'Advanced first', compare: (a, b) => LEVEL_ORDER[b.level] - LEVEL_ORDER[a.level] },
  { id: 'short', label: 'Fewest steps', compare: (a, b) => a.step_count - b.step_count },
  { id: 'long', label: 'Most steps', compare: (a, b) => b.step_count - a.step_count },
]

const MODULE_FILTERS = [
  { id: 'Beginner', label: 'Beginner' },
  { id: 'Intermediate', label: 'Intermediate' },
  { id: 'Advanced', label: 'Advanced' },
  { id: 'badge', label: 'Earns a badge' },
]

function ModuleRow({
  module,
  badgeName,
  favorite,
}: {
  module: Module
  badgeName: string | null
  favorite: boolean
}) {
  const [open, setOpen] = useState(false)
  const enroll = useEnroll()
  const toggleFavorite = useToggleFavorite()
  const prefetch = usePrefetch()

  return (
    <li
      className={`group relative shrink-0 rounded-card border transition-[border-color,box-shadow] hover:border-orange hover:shadow-glow-strong ${
        open ? 'border-orange' : 'border-muted'
      }`}
    >
      <div className="flex min-h-120 items-start py-19 pl-22">
        <div className="h-84 w-248 shrink-0 rounded-thumb bg-placeholder" aria-hidden />

        <div className="ml-36 w-414 shrink-0 pt-16">
          <h3 className="truncate text-heading leading-[1.2] text-ink">
            <Link to={`/modules/${module.id}`} {...prefetch(() => moduleDetailQuery(module.id))} className="hover:text-flame focus-visible:outline-2 focus-visible:outline-orange">
              {module.title}
            </Link>
          </h3>
          <div className="mt-14 flex items-center gap-22">
            <LevelTag level={module.level} />
            <span className="text-caption leading-[1.2] text-ink">{module.step_count} Learning Steps</span>
          </div>
        </div>

        <div className="min-w-0 flex-1 pt-23 pr-230 text-caption leading-[1.2] text-muted">
          {module.skills && <p className={`capitalize ${open ? '' : 'truncate'}`}>Skills Acquired: {module.skills}</p>}
          <p className={module.skills ? 'mt-16' : ''}>{badgeName ? `Badge: ${badgeName}` : 'No Badge'}</p>
          {enroll.error && <p className="mt-8 text-flame">{enroll.error.message}</p>}
        </div>
      </div>

      <IconButton
        icon={chevronIcon}
        label={open ? 'Show less' : 'Show more'}
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className={`absolute top-9 right-40 transition-transform ${open ? 'rotate-180' : ''}`}
      />
      <IconButton
        icon={favorite ? starFilledIcon : starOutlineIcon}
        label={favorite ? 'Remove from favorites' : 'Add to favorites'}
        aria-pressed={favorite}
        disabled={toggleFavorite.isPending}
        onClick={() => toggleFavorite.mutate({ moduleId: module.id, favorite: !favorite })}
        className={`absolute top-55 right-143 ${
          favorite ? '' : 'opacity-0 group-focus-within:opacity-100 group-hover:opacity-100'
        }`}
      />
      <PillButton
        disabled={enroll.isPending}
        onClick={() => enroll.mutate(module.id)}
        className="absolute top-62 right-39 disabled:opacity-60"
      >
        {enroll.isPending ? '…' : 'Enroll'}
      </PillButton>
    </li>
  )
}

export function Modules() {
  const modules = useModules()
  const enrollments = useEnrollments()
  const favorites = useFavorites()
  const badges = useBadges()
  const [favoritesOnly, setFavoritesOnly] = useState(false)
  const [query, setQuery] = useState('')
  const [filters, setFilters] = useState<string[]>([])
  const [sort, setSort] = useState(MODULE_SORTS[0].id)

  const byId = useMemo(() => new Map((modules.data ?? []).map((m) => [m.id, m])), [modules.data])
  const badgeNames = useMemo(() => new Map((badges.data ?? []).map((b) => [b.id, b.name])), [badges.data])
  const favoriteIds = useMemo(() => new Set((favorites.data ?? []).map((f) => f.module_id)), [favorites.data])
  const enrolledIds = useMemo(() => new Set((enrollments.data ?? []).map((e) => e.module_id)), [enrollments.data])

  const enrolled = (enrollments.data ?? []).flatMap((e) => {
    const m = byId.get(e.module_id)
    return m ? [{ module: m, enrollment: e }] : []
  })
  // Levels ticked in the filter are OR'd together; "Earns a badge" narrows further.
  const levels = filters.filter((f) => f !== 'badge')
  const explore = sortBy(
    (modules.data ?? []).filter(
      (m) =>
        !enrolledIds.has(m.id) &&
        (!favoritesOnly || favoriteIds.has(m.id)) &&
        (!levels.length || levels.includes(m.level)) &&
        (!filters.includes('badge') || !!m.badge_id) &&
        matches(query, m.title, m.topic, m.skills),
    ),
    MODULE_SORTS,
    sort,
  )
  const narrowed = !!query.trim() || filters.length > 0

  const loading = modules.isPending || enrollments.isPending
  const error = modules.error ?? enrollments.error
  const isSplit = useOptionalScribbySplit()?.mode === 'split'

  return (
    <div className="-ml-13 flex h-full flex-col">
      <PageHeader
        className="ml-13"
        title="Currently Enrolled"
        actions={
          <>
            {!isSplit && (
              <>
                <ScribbyDoLink to="/modules/scribby-do" caption="Sandbox" />
                <span className="mx-6 h-28 w-px bg-chip" aria-hidden="true" />
              </>
            )}
            <IconButton
              icon={starDarkIcon}
              label={favoritesOnly ? 'Show all modules' : 'Show favorites only'}
              aria-pressed={favoritesOnly}
              onClick={() => setFavoritesOnly((f) => !f)}
              className={favoritesOnly ? 'bg-gold/40' : ''}
            />
            <OutlineButton className="mr-17 ml-9">See All</OutlineButton>
          </>
        }
      />

      {loading ? (
        <LoadingState />
      ) : error ? (
        <ErrorState
          error={error}
          onRetry={() => {
            modules.refetch()
            enrollments.refetch()
          }}
        />
      ) : (
        <>
          {enrolled.length > 0 ? (
            <div className="mt-3">
              <EnrolledCarousel items={enrolled} />
            </div>
          ) : (
            <p className="mt-3 flex h-162 items-center rounded-card border border-dashed border-muted px-37 text-body text-muted">
              You’re not enrolled in any modules yet — pick one below to get started.
            </p>
          )}

          <div className="relative z-10 mt-41 flex h-44 items-center justify-between">
            {/*
              Explore sits on the same centre line as the three icons on the right (the row is h-44,
              the icons' height). The icons' artwork sits ~1 px below their box centre, so the label
              is nudged down to match: translate-y-[0.1rem] = 1 px (raise/lower it to fine-tune).
              Left indent: ml-40 (px) — other section labels keep theirs.
            */}
            <div className="flex h-44 translate-y-[0.1rem] items-center">
              <SectionLabel indent="ml-40">Explore</SectionLabel>
            </div>
            <div className="mr-17 flex items-center gap-9">
              <SearchToggle
                icon={binocularsIcon}
                size={44}
                label="Search modules"
                placeholder="Search titles, topics, skills…"
                value={query}
                onChange={setQuery}
              />
              <FilterMenu icon={filterIcon} size={44} options={MODULE_FILTERS} value={filters} onChange={setFilters} />
              <SortMenu icon={sortIcon} size={44} options={MODULE_SORTS} value={sort} onChange={setSort} />
            </div>
          </div>

          {/* Padding gives the hover glow (25 px blur) room inside the scroll area; the negative margins keep the cards where they were. */}
          <ul className="-mx-30 -mt-20 mb-60 flex min-h-0 flex-1 flex-col gap-25 overflow-y-auto px-30 pt-24 pb-30">
            {explore.map((m) => (
              <ModuleRow
                key={m.id}
                module={m}
                badgeName={m.badge_id ? (badgeNames.get(m.badge_id) ?? null) : null}
                favorite={favoriteIds.has(m.id)}
              />
            ))}
            {explore.length === 0 && (
              <li className="py-40 text-center text-body text-muted">
                {narrowed
                  ? 'No modules match your search or filters.'
                  : favoritesOnly
                  ? 'No favorite modules yet. Tap ☆ on a module to add it.'
                  : 'You’re enrolled in every module. Nice work!'}
              </li>
            )}
          </ul>
        </>
      )}
    </div>
  )
}
