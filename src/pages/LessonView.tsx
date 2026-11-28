import { CheckCircle2, ChevronLeft, ChevronRight, Circle, EllipsisVertical, FlaskConical, Lock, Sparkles, Star } from 'lucide-react'
import { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useAuth } from '../auth/context'
import mascot from '../assets/figma/mascot.webp'
import { ModuleBackdrop } from '../components/LessonOrbs'
import { RichTextView } from '../components/RichTextEditor'
import { LessonChat } from '../components/RisseChat'
import { ScribbyDoLink } from '../components/ScribbyDoLink'
import { useOptionalScribbySplit } from '../components/scribbySplit'
import { ErrorState, LoadingState, PillButton } from '../components/ui'
import { useCompleteLesson, useModuleDetail, useOpenLesson, type ModuleDetail } from '../data/learn'
import { useLessonTimer } from '../data/studyTime'
import { useModulePlugins } from '../data/modulePlugins'
import { useFavorites, useToggleFavorite } from '../data/queries'
import { useExperimentalMode } from '../experimental/useExperimentalMode'

const ExperimentalLessonView = lazy(() =>
  import('../experimental/ExperimentalLessonView').then((m) => ({
    default: m.ExperimentalLessonView,
  })),
)

/*
 * A lesson (MODULES_1): one white panel in a soft gold frame — back, "Module",
 * the lesson title, topic tag + module name, favourite / lessons menu, then the
 * lesson content. Risse sits in the panel's corner; clicking it opens the chat
 * (MODULES_2): the panel slides right and the chat fills the left column.
 */

const TAG_COLORS = { Beginner: 'bg-gold', Intermediate: 'bg-pink', Advanced: 'bg-indigo' } as const

/** Frame offsets (design px) from the main content box: closed = Module_1, open = Module_2. */
const FRAME = { closed: -46, open: 489, right: -43 }

function LessonsMenu({ data, currentId, moduleId }: { data: ModuleDetail; currentId: string; moduleId: string }) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const onDown = (e: PointerEvent) => !ref.current?.contains(e.target as Node) && setOpen(false)
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    window.addEventListener('pointerdown', onDown)
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('pointerdown', onDown)
      window.removeEventListener('keydown', onKey)
    }
  }, [open])
  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-label="Lessons in this module"
        title="Lessons"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="flex size-44 items-center justify-center rounded-full text-ink hover:bg-chip/60"
      >
        <EllipsisVertical className="size-24" />
      </button>
      {open && (
        <div className="absolute top-full right-0 z-20 mt-6 w-340 rounded-control bg-white py-8 shadow-card">
          <Link to={`/modules/${moduleId}`} className="block px-18 py-8 text-caption text-subtle hover:bg-chip/50 hover:text-ink">
            Module overview
          </Link>
          <div className="my-4 h-px bg-chip" />
          <ol className="max-h-420 overflow-y-auto">
            {data.lessons.map((l, i) => {
              const st = data.status.get(l.id)
              return (
                <li key={l.id}>
                  <Link
                    to={`/modules/${moduleId}/lessons/${l.id}`}
                    onClick={() => setOpen(false)}
                    aria-current={l.id === currentId ? 'page' : undefined}
                    className={`flex items-center gap-10 px-18 py-8 text-caption hover:bg-chip/50 ${
                      l.id === currentId ? 'font-bold text-flame' : 'text-ink'
                    }`}
                  >
                    {st === 'done' ? (
                      <CheckCircle2 className="size-16 shrink-0 text-orange" />
                    ) : st === 'locked' ? (
                      <Lock className="size-16 shrink-0 text-muted" />
                    ) : (
                      <Circle className="size-16 shrink-0 text-muted" />
                    )}
                    <span className="truncate">
                      {i + 1}. {l.title}
                    </span>
                  </Link>
                </li>
              )
            })}
          </ol>
        </div>
      )}
    </div>
  )
}

export function LessonView() {
  const { moduleId = '', lessonId = '' } = useParams()
  const navigate = useNavigate()
  const { user } = useAuth()
  const { enabled: experimentalMode, toggle: toggleExperimentalMode } = useExperimentalMode()
  const detail = useModuleDetail(moduleId)
  const openLesson = useOpenLesson(moduleId)
  const complete = useCompleteLesson(moduleId)
  const favorites = useFavorites()
  const toggleFavorite = useToggleFavorite()
  const favorite = !!favorites.data?.some((f) => f.module_id === moduleId)
  const [celebrate, setCelebrate] = useState(false)
  const [chatOpen, setChatOpen] = useState(false)
  const [chatWide, setChatWide] = useState(false)
  const closeChat = useCallback(() => {
    setChatOpen(false)
    setChatWide(false)
  }, [])
  const opened = useRef<string | null>(null)
  const scrollRef = useRef<HTMLDivElement>(null)

  const data = detail.data
  const index = data?.lessons.findIndex((l) => l.id === lessonId) ?? -1
  const lesson = index >= 0 ? data!.lessons[index] : null
  const status = lesson ? data!.status.get(lesson.id) : undefined
  const plugins = useModulePlugins(moduleId, Boolean(status && status !== 'locked'))
  const activity = status && status !== 'locked'
    ? plugins.data?.find((plugin) => plugin.lesson_id === lessonId) : undefined
  const completionActivity = data?.enrollment?.completed_at
    ? plugins.data?.find((plugin) => plugin.lesson_id === null) : undefined
  const prev = index > 0 ? data!.lessons[index - 1] : null
  const next = data && index >= 0 && index < data.lessons.length - 1 ? data.lessons[index + 1] : null

  // Silent study timer for mentors (only on lessons the student can open).
  useLessonTimer(lesson && status !== 'locked' ? lesson.id : null)

  // Persist the resume point once per lesson visit (only for lessons the student can open).
  useEffect(() => {
    if (lesson && status !== 'locked' && opened.current !== lesson.id) {
      opened.current = lesson.id
      openLesson.mutate(lesson.id)
    }
  }, [lesson, status, openLesson])

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: 0 })
  }, [lessonId])

  const markComplete = () => {
    if (!lesson || !data) return
    const willFinish = data.completed.size + 1 === data.lessons.length
    complete.mutate(lesson.id, { onSuccess: () => willFinish && setCelebrate(true) })
  }

  const go = (id: string) => navigate(`/modules/${moduleId}/lessons/${id}`)
  const split = useOptionalScribbySplit()
  const isSplit = split?.mode === 'split'
  const showChat = chatOpen && lesson && status !== 'locked'
  const tag = data?.module.topics?.[0] || data?.module.topic || data?.module.level

  return (
    <div className="relative h-full">
      <ModuleBackdrop />

      {/* MODULES_2: chat column, left of the lesson */}
      {showChat && (
        <div
          className={`absolute top-0 bottom-36 -left-29 z-10 motion-safe:animate-[recall-pop_200ms_ease-out] ${
            chatWide ? 'right-0' : 'w-495'
          }`}
        >
          <LessonChat
            key={lesson.id}
            lessonId={lesson.id}
            lessonTitle={lesson.title}
            expanded={chatWide}
            onToggleExpand={() => setChatWide((w) => !w)}
            onClose={closeChat}
          />
        </div>
      )}

      {/* The lesson panel (soft gold frame + white card) */}
      <div
        aria-hidden={Boolean(showChat && chatWide)}
        className={`absolute top-16 bottom-20 rounded-[5.2rem] bg-gold/12 p-20 shadow-[0_0_4rem_0.5rem_rgb(247_184_1/0.18)] transition-[left,right,opacity] duration-500 ease-out ${
          showChat && chatWide ? 'pointer-events-none opacity-0' : 'opacity-100'
        }`}
        style={{
          left: `${(showChat ? FRAME.open : (isSplit ? 12 : FRAME.closed)) / 10}rem`,
          right: `${(isSplit ? 12 : FRAME.right) / 10}rem`,
        }}
      >
        <div className="relative flex h-full flex-col overflow-hidden rounded-[4rem] bg-[#fcfcfc]">
          {detail.isPending ? (
            <div className="px-86 pt-150">
              <LoadingState />
            </div>
          ) : detail.error ? (
            <div className="px-86 pt-150">
              <ErrorState error={detail.error} onRetry={() => detail.refetch()} />
            </div>
          ) : !data || !lesson ? (
            <div className="px-86 pt-150">
              <ErrorState error={new Error('This lesson isn’t available.')} />
            </div>
          ) : (
            <>
              {/* Header */}
              <header className={`relative shrink-0 pt-34 ${isSplit ? 'pr-24 pl-64' : 'pr-40 pl-86'}`}>
                <button
                  type="button"
                  onClick={() => navigate(`/modules/${moduleId}`)}
                  aria-label="Back to module"
                  title="Back to module"
                  className={`absolute top-62 flex size-40 items-center justify-center rounded-full text-subtle hover:bg-chip/60 hover:text-ink ${
                    isSplit ? 'left-18' : 'left-34'
                  }`}
                >
                  <ChevronLeft className="size-28" />
                </button>
                <div className="flex flex-wrap items-start justify-between gap-x-20 gap-y-12">
                  <div className="min-w-0 flex-1">
                    <p className="text-caption leading-[1.2] font-bold text-orange">Module</p>
                    <h1 className="mt-6 truncate text-[4.2rem] leading-[1.2] font-bold text-ink">{lesson.title}</h1>
                    <div className="mt-16 flex items-center gap-14">
                      <span
                        className={`inline-flex h-19 max-w-260 items-center truncate rounded-full px-10 text-tiny leading-none text-paper ${
                          TAG_COLORS[data.module.level]
                        }`}
                      >
                        {tag}
                      </span>
                      <Link to={`/modules/${moduleId}`} className="truncate text-caption text-subtle hover:text-flame">
                        {data.module.title}
                      </Link>
                    </div>
                  </div>
                  <div className="mt-24 flex shrink-0 items-center gap-12">
                    {activity && !isSplit && (
                      <>
                        <ScribbyDoLink activity={activity} moduleTitle={data.module.title} />
                        <span className="h-28 w-px bg-chip" aria-hidden="true" />
                      </>
                    )}
                    <div className="flex items-center gap-6">
                      {status !== 'locked' && (
                        <button
                          type="button"
                          aria-pressed={experimentalMode}
                          onClick={toggleExperimentalMode}
                          title={experimentalMode ? 'Switch back to classic lesson view' : 'Try interactive lesson beta'}
                          className={`inline-flex h-34 items-center gap-6 rounded-full border px-12 text-tiny transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange ${
                            experimentalMode
                              ? 'border-orange/45 bg-gold/20 font-semibold text-flame'
                              : 'border-chip bg-white/80 text-subtle hover:border-orange/50 hover:text-ink'
                          }`}
                        >
                          <FlaskConical className="size-14 shrink-0" />
                          <span className="whitespace-nowrap">Interactive (Beta)</span>
                        </button>
                      )}
                      <button
                        type="button"
                        aria-label={favorite ? 'Remove module from favorites' : 'Add module to favorites'}
                        aria-pressed={favorite}
                        title={favorite ? 'Favorited' : 'Favorite'}
                        disabled={toggleFavorite.isPending}
                        onClick={() => toggleFavorite.mutate({ moduleId, favorite: !favorite })}
                        className="flex size-44 items-center justify-center rounded-full text-ink hover:bg-chip/60"
                      >
                        <Star className={`size-24 ${favorite ? 'fill-gold text-gold' : ''}`} strokeWidth={2} />
                      </button>
                      <LessonsMenu data={data} currentId={lesson.id} moduleId={moduleId} />
                    </div>
                  </div>
                </div>
              </header>

              {/* Content */}
              <div
                ref={scrollRef}
                className={`lesson-prose min-h-0 flex-1 overflow-y-auto pt-56 ${
                  isSplit
                    ? 'pr-32 pb-84 pl-40'
                    : chatOpen
                      ? 'is-compact pr-60 pb-60 pl-86'
                      : 'pr-86 pb-96 pl-86'
                }`}
              >
                {status === 'locked' ? (
                  <div className="flex max-w-760 flex-col gap-16 rounded-card border border-dashed border-muted p-32">
                    <p className="flex items-center gap-10 text-heading text-ink">
                      <Lock className="size-24 text-muted" /> This lesson is locked
                    </p>
                    <p className="text-body text-subtle">Finish these lessons first:</p>
                    <ul className="flex flex-col gap-8">
                      {data.prerequisites
                        .filter((p) => p.lesson_id === lesson.id && !data.completed.has(p.requires_id))
                        .map((p) => {
                          const req = data.lessons.find((l) => l.id === p.requires_id)
                          return req ? (
                            <li key={req.id}>
                              <Link to={`/modules/${moduleId}/lessons/${req.id}`} className="text-body text-orange hover:underline">
                                {req.title} →
                              </Link>
                            </li>
                          ) : null
                        })}
                    </ul>
                  </div>
                ) : lesson.content ? (
                  experimentalMode ? (
                    <Suspense fallback={<LoadingState label="Loading interactive view…" />}>
                      <ExperimentalLessonView key={lesson.id} lesson={lesson} userId={user?.id ?? 'guest'} />
                    </Suspense>
                  ) : (
                    <RichTextView key={lesson.id} value={lesson.content} />
                  )
                ) : (
                  <p className="text-body text-muted">Your mentor hasn’t written this lesson yet.</p>
                )}

                {/* Lesson navigation + completion, at the end of the lesson */}
                <footer className="mt-56 flex items-center justify-between gap-16 border-t border-chip pt-24">
                  <button
                    type="button"
                    disabled={!prev}
                    onClick={() => prev && go(prev.id)}
                    className="flex min-w-0 items-center gap-6 rounded-full px-14 py-8 text-caption text-subtle hover:bg-chip/60 hover:text-ink disabled:invisible"
                  >
                    <ChevronLeft className="size-18 shrink-0" /> <span className="truncate">{prev?.title ?? 'Previous'}</span>
                  </button>
                  <span className="flex shrink-0 items-center gap-14">
                    <span className="text-caption text-muted">
                      Lesson {index + 1} of {data.lessons.length}
                    </span>
                    {status === 'done' ? (
                      <span className="flex items-center gap-8 text-body text-orange">
                        <CheckCircle2 className="size-22" /> Completed
                      </span>
                    ) : status === 'available' ? (
                      <PillButton onClick={markComplete} disabled={complete.isPending} className="h-44 px-24 disabled:opacity-60">
                        {complete.isPending ? 'Saving…' : 'Mark as complete'}
                      </PillButton>
                    ) : null}
                  </span>
                  <button
                    type="button"
                    disabled={!next}
                    onClick={() => next && go(next.id)}
                    // Once this lesson is complete, the way on is highlighted in orange.
                    className={`flex min-w-0 items-center gap-6 rounded-full px-14 py-8 text-caption disabled:invisible ${
                      status === 'done' ? 'font-bold text-orange hover:bg-orange/10 hover:text-flame' : 'text-subtle hover:bg-chip/60 hover:text-ink'
                    }`}
                  >
                    <span className="truncate">{next?.title ?? 'Next'}</span> <ChevronRight className="size-18 shrink-0" />
                  </button>
                </footer>
                {complete.error && <p className="mt-8 text-caption text-flame">{complete.error.message}</p>}
              </div>
            </>
          )}
        </div>
      </div>

      {/* Floating RisseCharacter (AI chat launcher) — zero layout footprint */}
      {!chatOpen && lesson && status !== 'locked' && (
        <button
          type="button"
          aria-label="Chat with Risse"
          title="Chat with Risse"
          onClick={() => setChatOpen(true)}
          className={`group pointer-events-auto absolute z-30 rounded-full focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-orange ${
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
      )}

      {/* Module finished → star earned */}
      {celebrate && data && (
        <div role="dialog" aria-modal="true" aria-labelledby="star-earned" className="fixed inset-0 z-50 flex items-center justify-center bg-night/55 p-40">
          <div className="w-620 rounded-panel bg-paper px-48 py-44 text-center shadow-[0_0_6rem_1rem_rgb(247_184_1/0.45)]">
            <Sparkles className="mx-auto size-56 text-gold" />
            <h2 id="star-earned" className="mt-16 text-name font-bold text-ink">
              You earned a star!
            </h2>
            <p className="mt-12 text-body text-subtle">
              You finished <strong className="text-ink">{data.module.title}</strong>. A new white star now shines in Your
              Space. Tap it to take Recall and give it color, then Application to help it grow.
            </p>
            {completionActivity && (
              <div className="mt-20 flex justify-center">
                <ScribbyDoLink
                  activity={completionActivity}
                  moduleTitle={data.module.title}
                  onOpen={() => setCelebrate(false)}
                />
              </div>
            )}
            <div className="mt-28 flex items-center justify-center gap-16">
              <PillButton autoFocus onClick={() => navigate('/')} className="h-49 px-28">
                See Your Space
              </PillButton>
              <button type="button" onClick={() => navigate('/modules')} className="text-body text-subtle hover:text-ink">
                Back to modules
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
