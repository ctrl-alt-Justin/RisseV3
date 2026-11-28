import { ArrowRight, Circle } from 'lucide-react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import checkCircle from '../assets/figma/icon-check-circle.svg'
import kebabIcon from '../assets/figma/icon-kebab.svg'
import starFilledIcon from '../assets/figma/icon-star-filled.svg'
import starOutlineIcon from '../assets/figma/icon-star-outline.svg'
import backIcon from '../assets/figma/lg-back.svg'
import mascot from '../assets/figma/mascot.webp'
import { LessonGraph, ModuleBackdrop } from '../components/LessonOrbs'
import { RichTextView } from '../components/RichTextEditor'
import { useRisseTransition } from '../components/risseTransition'
import { ErrorState, IconButton, LoadingState } from '../components/ui'
import { ScribbyDoLink } from '../components/ScribbyDoLink'
import { useOptionalScribbySplit } from '../components/scribbySplit'
import { useModuleDetail, useModulePrerequisites, type ModuleDetail } from '../data/learn'
import { useModulePlugins } from '../data/modulePlugins'
import { useBadges, useFavorites, useToggleFavorite } from '../data/queries'
import { badgeArt, EARNED_TIER, LOCKED_TIER } from '../lib/badges'

const TAG_COLORS = { Beginner: 'bg-gold', Intermediate: 'bg-pink', Advanced: 'bg-indigo' } as const

function StatusLine({ detail, moduleId }: { detail: ModuleDetail; moduleId: string }) {
  const { lessons, completed, nextLessonId, enrollment } = detail
  if (lessons.length === 0) return <span className="text-body text-muted">Lessons coming soon</span>
  const done = !!enrollment?.completed_at
  // A finished module points back to its first lesson for review.
  const next = done ? lessons[0] : lessons.find((l) => l.id === nextLessonId)
  if (!next) return <span className="text-body text-muted">Finish the unlocked lessons to continue</span>
  const label = done ? 'Module complete' : completed.size === 0 ? 'Start your first lesson' : `Continue: ${next.title}`
  return (
    <Link
      to={`/modules/${moduleId}/lessons/${next.id}`}
      className="group flex items-center gap-6 text-body text-muted hover:text-flame"
    >
      {label}
      {completed.size > 0 && !done && (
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
  const prereqs = useModulePrerequisites(module.id)
  const badge = badges.data?.find((b) => b.id === module.badge_id)
  const earned = !!detail.enrollment?.completed_at
  const art = badge ? (badgeArt(badge.id, earned ? EARNED_TIER : LOCKED_TIER) ?? badge.image_url) : null
  const skills = module.skills
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)

  return (
    <aside className="relative h-690 w-600 shrink-0">
      {/* Soft gold glow frame */}
      <div className="absolute inset-4 rounded-[6.1rem] bg-gold/15 shadow-[0_0_2.5rem_0_rgb(247_184_1/0.25)]" aria-hidden />
      {/* Cover */}
      <div className="absolute top-21 left-22 h-231 w-557 rounded-panel bg-muted" aria-hidden />
      {/* Body */}
      <div className="absolute top-129 left-22 flex h-540 w-557 flex-col rounded-panel bg-paper px-33 pt-42 pb-32">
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

        <div className="mt-auto grid grid-cols-[19rem_1fr] gap-x-22">
          <section>
            <h2 className="text-body leading-[1.2] font-bold text-orange">Prerequisites</h2>
            {prereqs.data?.length ? (
              <ul className="mt-18 ml-15 flex max-h-120 flex-col gap-8 overflow-y-auto">
                {prereqs.data.map((m) => (
                  <li key={m.id} className="flex items-start gap-10 text-[1.5rem] leading-[1.25] text-ink">
                    {m.done ? (
                      <img src={checkCircle} alt="Done" className="mt-1 size-20 shrink-0" />
                    ) : (
                      <Circle className="mt-1 size-20 shrink-0 text-muted" aria-label="Not done yet" />
                    )}
                    <Link to={`/modules/${m.id}`} className="hover:text-flame">
                      {m.title}
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <>
                <p className="mt-24 ml-17 flex items-center gap-10 text-[1.5rem] text-ink">
                  <img src={checkCircle} alt="" className="size-20" /> None
                </p>
                <p className="mt-14 ml-15 w-142 text-[1.2rem] leading-[1.25] text-muted">
                  No earlier module is required to start.
                </p>
              </>
            )}
          </section>
          <section>
            <h2 className="text-body leading-[1.2] font-bold text-orange">Module Badge</h2>
            {badge ? (
              <div className="mt-16 flex items-center gap-16">
                <div className="relative h-99 w-95 shrink-0 overflow-hidden">
                  {art ? (
                    <img
                      src={art}
                      alt={earned ? 'Badge earned' : 'Badge not earned yet'}
                      className="absolute inset-0 size-full object-contain"
                    />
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
  const plugins = useModulePlugins(moduleId, Boolean(detail.data?.enrollment?.completed_at))
  const completionActivity = detail.data?.enrollment?.completed_at
    ? plugins.data?.find((activity) => activity.lesson_id === null) : undefined
  const favorites = useFavorites()
  const toggleFavorite = useToggleFavorite()
  const favorite = !!favorites.data?.some((f) => f.module_id === moduleId)
  const isSplit = useOptionalScribbySplit()?.mode === 'split'
  const { openAskRisse, isTransitioning } = useRisseTransition()

  return (
    <div className="relative h-full">
      <ModuleBackdrop />
      <IconButton
        icon={backIcon}
        label="Back to modules"
        onClick={() => navigate('/modules')}
        // Centred on the module title: 62 + "Module" line (22) + 20 + half the title line (24) − half the button (24).
        className="absolute top-104 -left-22 rotate-90"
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
          <header className={`absolute top-62 left-34 ${completionActivity && !isSplit ? 'right-400' : 'right-160'}`}>
            <p className="text-body leading-[1.2] font-bold text-orange">Module</p>
            <h1 className="mt-10 text-[4.045rem] leading-[1.2] font-bold text-ink">{detail.data.module.title}</h1>
            <div className="mt-10 flex items-center gap-17">
              <span
                className={`inline-flex h-19 items-center rounded-full px-10 text-tiny leading-[1.2] text-paper ${
                  TAG_COLORS[detail.data.module.level]
                }`}
              >
                {detail.data.module.level}
              </span>
              <StatusLine detail={detail.data} moduleId={moduleId} />
            </div>
          </header>
          <div className="absolute top-86 right-39 flex items-center gap-12">
            {completionActivity && !isSplit && (
              <>
                <ScribbyDoLink activity={completionActivity} moduleTitle={detail.data.module.title} />
                <span className="h-28 w-px bg-chip" aria-hidden="true" />
              </>
            )}
            <div className="flex items-center gap-10">
              <IconButton
                icon={favorite ? starFilledIcon : starOutlineIcon}
                label={favorite ? 'Remove from favorites' : 'Add to favorites'}
                aria-pressed={favorite}
                disabled={toggleFavorite.isPending}
                onClick={() => toggleFavorite.mutate({ moduleId, favorite: !favorite })}
              />
              <IconButton icon={kebabIcon} label="More options" />
            </div>
          </div>

          {/* Lesson orbs */}
          <section aria-label="Lessons" className="absolute top-270 right-650 left-0 h-640">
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
          <div className="absolute top-229 right-24">
            <InfoCard detail={detail.data} />
          </div>

          {/* Floating RisseCharacter (AI chat launcher) */}
          <button
            type="button"
            data-risse-mascot
            aria-label="Ask Risse"
            title="Ask Risse"
            disabled={isTransitioning}
            onClick={(e) => openAskRisse(e.currentTarget, { moduleId })}
            className={`group absolute z-20 rounded-full focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-orange ${
              isSplit ? 'right-18 bottom-18 size-68' : 'right-24 bottom-24 size-84'
            }`}
          >
            <span className="pointer-events-none absolute -top-28 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-night/90 px-10 py-3 text-tiny font-medium text-paper opacity-0 shadow-sm transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
              Ask Risse
            </span>
            <img
              src={mascot}
              alt=""
              className="size-full drop-shadow-[0_0.6rem_1rem_rgb(0_0_0/0.25)] transition-[transform,filter] duration-200 ease-out group-hover:scale-110 group-hover:drop-shadow-[0_0.8rem_1.4rem_rgb(0_0_0/0.35)] group-focus-visible:scale-110"
            />
          </button>
        </>
      )}
    </div>
  )
}
