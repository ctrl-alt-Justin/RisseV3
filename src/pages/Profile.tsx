import kebabIcon from '../assets/figma/icon-kebab.svg'
import { ProfileCard, Stat } from '../components/ProfileCard'
import { ErrorState, IconButton, LoadingState, PageHeader, SectionLabel } from '../components/ui'
import {
  useBadges,
  useProfile,
  useProjects,
  useSkills,
  useUserBadges,
} from '../data/queries'
import { useStars } from '../data/learn'
import { useMasteredCount } from '../data/recall'
import { badgeArt } from '../lib/badges'
import type { Project } from '../lib/database.types'

function FeaturedProject({ project }: { project: Project }) {
  return (
    <article className="relative h-447 w-510 shrink-0 overflow-hidden rounded-card border border-muted bg-paper transition-[border-color,box-shadow] duration-200 hover:border-orange hover:shadow-glow">
      {project.cover_url ? (
        <img src={project.cover_url} alt="" className="h-328 w-full rounded-card object-cover" />
      ) : (
        <div className="h-328 rounded-card bg-placeholder" aria-hidden />
      )}
      <h3 className="mt-29 ml-35 truncate pr-35 text-heading leading-[1.2] text-ink">{project.name}</h3>
      <p className="mt-11 ml-35 truncate pr-35 text-caption leading-[1.2] text-subtle">
        {project.tags.map((t) => `#${t}`).join(' ')}
      </p>
      <IconButton icon={kebabIcon} label={`More options for ${project.name}`} className="absolute top-29 right-29" />
    </article>
  )
}

export function Profile() {
  const profile = useProfile()
  const skills = useSkills()
  const projects = useProjects()
  const badges = useBadges()
  const userBadges = useUserBadges()
  const stars = useStars()

  const badgeById = new Map((badges.data ?? []).map((b) => [b.id, b]))
  const featured = (projects.data ?? []).filter((p) => p.featured)
  // Reaching Mastery (after Retention), not earning the star.
  const mastered = useMasteredCount(stars.data?.map((s) => s.module_id)).data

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
        ) : (
          <ErrorState error={new Error('Profile not found.')} />
        )}

        <section className="mt-37">
          <SectionLabel>Demonstrated Skills</SectionLabel>
          {skills.data?.length ? (
            <ul className="mt-22 ml-28 flex max-w-870 flex-wrap gap-x-9 gap-y-8">
              {skills.data.map((s) => (
                <li
                  key={s.skill}
                  className="flex h-31 items-center rounded-full bg-chip px-18 text-body leading-[1.2] text-ink capitalize"
                >
                  {s.skill}
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-16 ml-28 text-body text-muted">
              {skills.isPending ? 'Loading…' : 'Skills appear here as you complete modules.'}
            </p>
          )}
        </section>

        <section className="mt-43">
          <SectionLabel>Achievements</SectionLabel>
          {userBadges.data?.length ? (
            <ul className="mt-6 ml-28 flex flex-wrap gap-24">
              {userBadges.data.map((ub) => {
                const badge = badgeById.get(ub.badge_id)
                const art = badgeArt(ub.badge_id) ?? badge?.image_url
                return (
                  <li key={ub.badge_id}>
                    {/* Badge size: w-180 / h-185 below (the art is 312×320). Badge ↔ title gap: the figcaption's mt-2. */}
                    <figure className="flex w-180 flex-col items-center">
                      <div className="relative h-185 w-180">
                        {art ? (
                          <img
                            src={art}
                            alt={`${badge?.name ?? ub.badge_id} badge`}
                            className="absolute inset-0 size-full object-contain drop-shadow-[0_0.4rem_0.8rem_rgb(0_0_0/0.18)]"
                          />
                        ) : (
                          <div className="absolute inset-20 rounded-card bg-placeholder" aria-hidden />
                        )}
                      </div>
                      <figcaption className="-mt-6 text-center text-[1.5rem] leading-[1.2] text-ink">{badge?.name ?? ub.badge_id}</figcaption>
                    </figure>
                  </li>
                )
              })}
            </ul>
          ) : (
            <p className="mt-16 ml-28 text-body text-muted">
              {userBadges.isPending ? 'Loading…' : 'Finish a module to earn your first badge.'}
            </p>
          )}
        </section>
      </div>

      {/* Right column */}
      <aside className="-mr-15 ml-40 flex w-550 shrink-0 flex-col">
        <div className="mt-190 ml-5 flex">
          <Stat value={projects.data?.length} label="Projects" />
          <Stat value={mastered} label="Mastered" />
          <Stat value={userBadges.data?.length} label="Badges" />
        </div>
        <div className="mt-46 ml-4">
          <SectionLabel>Featured Projects</SectionLabel>
        </div>
        <div className="mt-12 mb-63 flex min-h-0 flex-1 flex-col gap-26 overflow-y-auto px-20 py-10">
          {featured.map((p) => (
            <FeaturedProject key={p.id} project={p} />
          ))}
          {!projects.isPending && featured.length === 0 && (
            <p className="px-12 text-body text-muted">Feature a project to show it off here.</p>
          )}
        </div>
      </aside>
    </div>
  )
}
