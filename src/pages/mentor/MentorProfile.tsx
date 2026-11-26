import { Link } from 'react-router-dom'
import { ProfileCard, Stat } from '../../components/ProfileCard'
import { ErrorState, LevelTag, LoadingState, PageHeader, SectionLabel } from '../../components/ui'
import { classDetailQuery, useClasses, useLibrary } from '../../data/mentor'
import { useProfile } from '../../data/queries'
import { formatDay } from '../../lib/format'
import { usePrefetch } from '../../lib/usePrefetch'

export function MentorProfile() {
  const profile = useProfile()
  const classes = useClasses()
  const library = useLibrary()
  const prefetch = usePrefetch()

  const published = (library.data ?? []).filter((m) => m.status === 'published')
  const drafts = (library.data ?? []).length - published.length
  const students = classes.data?.reduce((n, c) => n + c.studentCount, 0)

  return (
    <div className="flex h-full">
      {/* Left column */}
      <div className="min-w-0 flex-1">
        <PageHeader title="Profile" />

        {profile.isPending ? (
          <LoadingState />
        ) : profile.error ? (
          <ErrorState error={profile.error} onRetry={() => profile.refetch()} />
        ) : profile.data ? (
          <ProfileCard profile={profile.data} />
        ) : null}

        <section className="mt-37">
          <SectionLabel count={classes.data?.length}>Your Classes</SectionLabel>
          {classes.data?.length ? (
            <ul className="mt-22 ml-28 flex max-w-870 flex-wrap gap-x-9 gap-y-8">
              {classes.data.map((c) => (
                <li key={c.id}>
                  <Link
                    to={`/classes/${c.id}`}
                    {...prefetch(() => classDetailQuery(c.id))}
                    className="flex h-31 items-center gap-8 rounded-full bg-chip px-18 text-body leading-[1.2] text-ink transition-colors hover:bg-orange hover:text-paper"
                  >
                    {c.name}
                    <span className="text-caption opacity-70">· {c.studentCount}</span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-16 ml-28 text-body text-muted">
              {classes.isPending ? 'Loading…' : (
                <>
                  No classes yet.{' '}
                  <Link to="/classes" className="text-orange hover:underline">
                    Create one
                  </Link>
                </>
              )}
            </p>
          )}
        </section>

        <section className="mt-43">
          <SectionLabel>Teaching</SectionLabel>
          <p className="mt-16 ml-28 text-body text-subtle">
            {library.isPending
              ? 'Loading…'
              : `${published.length} published ${published.length === 1 ? 'module' : 'modules'}` +
                (drafts ? ` · ${drafts} ${drafts === 1 ? 'draft' : 'drafts'} in your Library` : '')}
          </p>
        </section>
      </div>

      {/* Right column */}
      <aside className="-mr-15 ml-40 flex w-550 shrink-0 flex-col">
        <div className="mt-190 ml-5 flex">
          <Stat value={classes.data?.length} label="Classes" />
          <Stat value={students} label="Students" />
          <Stat value={library.data ? published.length : undefined} label="Published" />
        </div>
        <div className="mt-46 ml-4">
          <SectionLabel>Published Modules</SectionLabel>
        </div>
        <div className="mt-12 mb-63 flex min-h-0 flex-1 flex-col gap-16 overflow-y-auto px-20 py-10">
          {published.map((m) => (
            <Link
              key={m.id}
              to={`/library/${m.id}`}
              className="block shrink-0 overflow-hidden rounded-card border border-muted bg-paper transition-[border-color,box-shadow] hover:border-orange hover:shadow-glow"
            >
              <div className="h-120 bg-placeholder" aria-hidden />
              <div className="px-28 py-20">
                <p className="truncate text-heading leading-[1.2] text-ink">{m.title}</p>
                <div className="mt-10 flex items-center gap-12">
                  <LevelTag level={m.level} />
                  <span className="text-caption text-subtle">
                    {m.step_count} {m.step_count === 1 ? 'lesson' : 'lessons'} · Edited {formatDay(m.updated_at)}
                  </span>
                </div>
              </div>
            </Link>
          ))}
          {!library.isPending && published.length === 0 && (
            <p className="px-12 text-body text-muted">
              Publish a module from your{' '}
              <Link to="/library" className="text-orange hover:underline">
                Library
              </Link>{' '}
              to show it here.
            </p>
          )}
        </div>
      </aside>
    </div>
  )
}
