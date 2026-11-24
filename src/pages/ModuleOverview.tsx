import { ArrowRight } from 'lucide-react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import checkCircle from '../assets/figma/icon-check-circle.svg'
import kebabIcon from '../assets/figma/icon-kebab.svg'
import starFilledIcon from '../assets/figma/icon-star-filled.svg'
import starOutlineIcon from '../assets/figma/icon-star-outline.svg'
import backIcon from '../assets/figma/lg-back.svg'
import { LessonGraph, ModuleBackdrop } from '../components/LessonOrbs'
import { RichTextView } from '../components/RichTextEditor'
import { ErrorState, IconButton, LoadingState } from '../components/ui'
import { useModuleDetail, type ModuleDetail } from '../data/learn'
import { useBadges, useFavorites, useToggleFavorite } from '../data/queries'
import { BADGE_ART } from '../lib/badges'

const TAG_COLORS = { Beginner: 'bg-gold', Intermediate: 'bg-pink', Advanced: 'bg-indigo' } as const

function StatusLine({ detail, moduleId }: { detail: ModuleDetail; moduleId: string }) {
  const { lessons, completed, nextLessonId, enrollment } = detail
  if (lessons.length === 0) return <span className="text-body text-muted">Lessons coming soon</span>
  if (enrollment?.completed_at) return null
  const next = lessons.find((l) => l.id === nextLessonId)
  if (!next) return <span className="text-body text-muted">Finish the unlocked lessons to continue</span>
  const label = completed.size === 0 ? 'Start your first lesson' : `Continue: ${next.title}`
  return (
    <Link
      to={`/modules/${moduleId}/lessons/${next.id}`}
      className="group flex items-center gap-6 text-body text-muted hover:text-flame"
    >
      {label}
      {completed.size > 0 && (
        <span className="text-subtle">
          · {completed.size}/{lessons.length}
        </span>
      )}
      <ArrowRight className="size-16 transition-transform group-hover:translate-x-2" />
    </Link>
  )
}

function InfoCard({ detail }: { detail: ModuleDetail }) {
  const badges = useBadges()
  const { module } = detail
  const badge = badges.data?.find((b) => b.id === module.badge_id)
  const art = badge ? (BADGE_ART[badge.id] ?? badge.image_url) : null
  const skills = module.skills
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)

  return (
    <aside className="relative h-690 w-692 shrink-0">
      {/* Soft gold glow frame */}
      <div className="absolute inset-0 rounded-[6.1rem] bg-gold/15 shadow-[0_0_4rem_1rem_rgb(247_184_1/0.25)]" aria-hidden />
      {/* Cover */}
      <div className="absolute top-21 left-22 h-231 w-649 rounded-panel bg-muted" aria-hidden />
      {/* Body */}
      <div className="absolute top-129 left-22 flex h-540 w-649 flex-col rounded-panel bg-paper px-33 pt-42 pb-32">
        <section className="min-h-0 shrink">
          <h2 className="text-body leading-[1.2] font-bold text-orange">Why This Matters</h2>
          <div className="mt-20 max-h-110 overflow-y-auto text-[2rem] leading-[1.2] text-ink [&_.rich-text]:text-[2rem] [&_.rich-text]:leading-[1.3]">
            {module.description ? (
              <RichTextView value={module.description} />
            ) : (
              <p>{module.topic || 'Your mentor hasn’t written an overview for this module yet.'}</p>
            )}
          </div>
        </section>

        <section className="mt-32">
          <h2 className="text-body leading-[1.2] font-bold text-orange">Skills Acquired</h2>
          {skills.length ? (
            <ul className="mt-20 ml-15 flex flex-wrap gap-x-9 gap-y-8">
              {skills.map((s) => (
                <li key={s} className="flex h-31 items-center rounded-full bg-chip px-18 text-body leading-[1.2] text-ink capitalize">
                  {s}
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-16 text-body text-muted">—</p>
          )}
        </section>

        <div className="mt-auto grid grid-cols-[22.7rem_1fr] gap-x-25">
          <section>
            <h2 className="text-body leading-[1.2] font-bold text-orange">Prerequisites</h2>
            <p className="mt-24 ml-17 flex items-center gap-10 text-[1.5rem] text-ink">
              <img src={checkCircle} alt="" className="size-20" /> None
            </p>
            <p className="mt-14 ml-15 w-142 text-[1.2rem] leading-[1.25] text-muted">No earlier module is required to start.</p>
          </section>
          <section>
            <h2 className="text-body leading-[1.2] font-bold text-orange">Module Badge</h2>
            {badge ? (
              <div className="mt-16 flex items-center gap-16">
                <div className="relative h-99 w-95 shrink-0 overflow-hidden">
                  {art ? (
                    <img src={art} alt="" className="absolute top-[-13.5%] left-[-13.22%] h-[127%] w-[126.43%] max-w-none" />
                  ) : (
                    <div className="absolute inset-12 rounded-control bg-placeholder" />
                  )}
                </div>
                <div className="min-w-0">
                  <p className="text-body leading-[1.2] text-ink">{badge.name}</p>
                  {badge.description && (
                    <p className="mt-8 text-[1.2rem] leading-[1.25] text-muted">{badge.description}</p>
                  )}
                </div>
              </div>
            ) : (
              <p className="mt-24 text-[1.5rem] text-muted">No badge for this module</p>
            )}
          </section>
        </div>
      </div>
    </aside>
  )
}

export function ModuleOverview() {
  const { moduleId = '' } = useParams()
  const navigate = useNavigate()
  const detail = useModuleDetail(moduleId)
  const favorites = useFavorites()
  const toggleFavorite = useToggleFavorite()
  const favorite = !!favorites.data?.some((f) => f.module_id === moduleId)

  return (
    <div className="relative h-full">
      <ModuleBackdrop />
      <IconButton
        icon={backIcon}
        label="Back to modules"
        onClick={() => navigate('/modules')}
        className="absolute top-92 -left-22 rotate-90"
      />

      {detail.isPending ? (
        <div className="pt-150">
          <LoadingState />
        </div>
      ) : detail.error ? (
        <div className="pt-150">
          <ErrorState error={detail.error} onRetry={() => detail.refetch()} />
        </div>
      ) : !detail.data ? (
        <div className="pt-150">
          <ErrorState error={new Error('This module isn’t available to you.')} />
        </div>
      ) : (
        <>
          {/* Header */}
          <header className="absolute top-62 left-34">
            <p className="text-body leading-[1.2] font-bold text-orange">Module</p>
            <h1 className="mt-16 text-[4.045rem] leading-[1.2] font-bold text-ink">{detail.data.module.title}</h1>
            <div className="mt-14 flex items-center gap-17">
              <span
                className={`inline-flex h-19 items-center rounded-full px-10 text-tiny leading-[1.2] text-paper ${
                  TAG_COLORS[detail.data.module.level]
                }`}
              >
                {detail.data.module.topic || detail.data.module.level}
              </span>
              <StatusLine detail={detail.data} moduleId={moduleId} />
            </div>
          </header>
          <div className="absolute top-90 right-39 flex gap-10">
            <IconButton
              icon={favorite ? starFilledIcon : starOutlineIcon}
              label={favorite ? 'Remove from favorites' : 'Add to favorites'}
              aria-pressed={favorite}
              disabled={toggleFavorite.isPending}
              onClick={() => toggleFavorite.mutate({ moduleId, favorite: !favorite })}
            />
            <IconButton icon={kebabIcon} label="More options" />
          </div>

          {/* Lesson orbs */}
          <section aria-label="Lessons" className="absolute top-300 left-34 h-560 w-667">
            {detail.data.lessons.length ? (
              <LessonGraph
                lessons={detail.data.lessons}
                prerequisites={detail.data.prerequisites}
                status={detail.data.status}
                currentId={detail.data.enrollment?.completed_at ? null : detail.data.nextLessonId}
                onOpen={(id) => navigate(`/modules/${moduleId}/lessons/${id}`)}
              />
            ) : (
              <p className="flex h-full items-center justify-center text-body text-muted">
                Your mentor is still preparing these lessons.
              </p>
            )}
          </section>

          {/* Info card */}
          <div className="absolute top-229 left-739">
            <InfoCard detail={detail.data} />
          </div>
        </>
      )}
    </div>
  )
}
