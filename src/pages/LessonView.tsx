import { CheckCircle2, ChevronLeft, ChevronRight, Lock, Sparkles } from 'lucide-react'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import attachIcon from '../assets/figma/icon-attach.svg'
import sendIcon from '../assets/figma/icon-send.svg'
import backIcon from '../assets/figma/lg-back.svg'
import { ModuleBackdrop } from '../components/LessonOrbs'
import { RichTextView } from '../components/RichTextEditor'
import { ErrorState, IconButton, LoadingState, PillButton } from '../components/ui'
import { useCompleteLesson, useModuleDetail, useOpenLesson } from '../data/learn'
import { useCreateLog, useProfile } from '../data/queries'
import { firstName } from '../lib/format'

const TAG_COLORS = { Beginner: 'bg-gold', Intermediate: 'bg-pink', Advanced: 'bg-indigo' } as const

/** Right-hand Risse panel (MODULES_3). Questions are saved to the student's Logs. */
function RissePanel({ lessonTitle }: { lessonTitle: string }) {
  const profile = useProfile()
  const createLog = useCreateLog()
  const [question, setQuestion] = useState('')
  const [notice, setNotice] = useState<string | null>(null)
  const name = firstName(profile.data?.full_name)

  const submit = (e?: FormEvent) => {
    e?.preventDefault()
    const text = question.trim()
    if (!text) return
    createLog.mutate(
      { question: text, projectId: null },
      {
        onSuccess: () => {
          setQuestion('')
          setNotice('Saved to your Logs. Your mentor and Risse can pick it up from there.')
        },
        onError: (err) => setNotice(`Couldn’t save: ${err.message}`),
      },
    )
  }

  return (
    <aside className="flex h-full w-530 shrink-0 flex-col rounded-panel bg-white/90 p-28 shadow-[0_0_3rem_rgb(247_184_1/0.25)]">
      <div className="min-h-0 flex-1 overflow-y-auto pr-8 text-body leading-[1.45] text-ink">
        <p>Welcome back{name ? `, ${name}` : ''}! 👋</p>
        <p className="mt-18">
          You’re on <strong>{lessonTitle}</strong>. Read it through, try things out, then mark it complete to unlock what
          comes next.
        </p>
        <p className="mt-18">Stuck on something? Ask below — your question is saved to your Logs so you can come back to it.</p>
        {notice && (
          <p role="status" className="mt-18 rounded-control bg-[#fdebc7] px-16 py-12 text-caption text-ink">
            {notice}
          </p>
        )}
      </div>
      <form
        onSubmit={submit}
        className="relative mt-16 h-124 shrink-0 rounded-panel border-[0.15rem] border-paper bg-linear-to-b from-paper from-[14.61%] to-[#fdebc7] shadow-[0_0_1rem_rgb(0_0_0/0.15)]"
      >
        <label htmlFor="lesson-ask" className="sr-only">
          Ask Risse
        </label>
        <textarea
          id="lesson-ask"
          rows={1}
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault()
              submit()
            }
          }}
          placeholder="Ask Risse"
          className="absolute inset-x-0 top-0 h-70 resize-none bg-transparent px-28 pt-22 text-body text-ink caret-orange outline-none placeholder:text-muted"
        />
        <IconButton icon={attachIcon} label="Attach file" className="absolute right-62 bottom-8" />
        <IconButton
          icon={sendIcon}
          label="Send"
          type="submit"
          disabled={!question.trim() || createLog.isPending}
          className="absolute right-14 bottom-8 disabled:opacity-40"
        />
      </form>
    </aside>
  )
}

export function LessonView() {
  const { moduleId = '', lessonId = '' } = useParams()
  const navigate = useNavigate()
  const detail = useModuleDetail(moduleId)
  const openLesson = useOpenLesson(moduleId)
  const complete = useCompleteLesson(moduleId)
  const [celebrate, setCelebrate] = useState(false)
  const opened = useRef<string | null>(null)

  const data = detail.data
  const index = data?.lessons.findIndex((l) => l.id === lessonId) ?? -1
  const lesson = index >= 0 ? data!.lessons[index] : null
  const status = lesson ? data!.status.get(lesson.id) : undefined
  const prev = index > 0 ? data!.lessons[index - 1] : null
  const next = data && index >= 0 && index < data.lessons.length - 1 ? data.lessons[index + 1] : null

  // Persist the resume point once per lesson visit (only for lessons the student can open).
  useEffect(() => {
    if (lesson && status !== 'locked' && opened.current !== lesson.id) {
      opened.current = lesson.id
      openLesson.mutate(lesson.id)
    }
  }, [lesson, status, openLesson])

  const markComplete = () => {
    if (!lesson || !data) return
    const willFinish = data.completed.size + 1 === data.lessons.length
    complete.mutate(lesson.id, { onSuccess: () => willFinish && setCelebrate(true) })
  }

  return (
    <div className="relative flex h-full flex-col">
      <ModuleBackdrop />
      <IconButton
        icon={backIcon}
        label="Back to module"
        onClick={() => navigate(`/modules/${moduleId}`)}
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
      ) : !data || !lesson ? (
        <div className="pt-150">
          <ErrorState error={new Error('This lesson isn’t available.')} />
        </div>
      ) : (
        <div className="flex min-h-0 flex-1 gap-40 pt-36 pb-36">
          {/* Lesson */}
          <div className="flex min-w-0 flex-1 flex-col pl-34">
            <header className="shrink-0">
              <p className="text-body leading-[1.2] font-bold text-orange">
                Lesson {index + 1} of {data.lessons.length}
              </p>
              <h1 className="mt-14 text-[4.045rem] leading-[1.2] font-bold text-ink">{lesson.title}</h1>
              <div className="mt-12 flex items-center gap-17">
                <span
                  className={`inline-flex h-19 items-center rounded-full px-10 text-tiny text-paper ${TAG_COLORS[data.module.level]}`}
                >
                  {data.module.topic || data.module.level}
                </span>
                <Link to={`/modules/${moduleId}`} className="text-body text-muted hover:text-flame">
                  {data.module.title}
                </Link>
              </div>
            </header>

            <div className="mt-28 min-h-0 flex-1 overflow-y-auto pr-24">
              {status === 'locked' ? (
                <div className="mt-20 flex max-w-760 flex-col gap-16 rounded-card border border-dashed border-muted bg-white/70 p-32">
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
                <RichTextView key={lesson.id} value={lesson.content} />
              ) : (
                <p className="text-body text-muted">Your mentor hasn’t written this lesson yet.</p>
              )}
            </div>

            {/* Lesson navigation + completion */}
            <footer className="mt-20 flex shrink-0 items-center justify-between border-t border-chip pt-20 pr-24">
              <button
                type="button"
                disabled={!prev}
                onClick={() => prev && navigate(`/modules/${moduleId}/lessons/${prev.id}`)}
                className="flex items-center gap-6 rounded-full px-14 py-8 text-body text-subtle hover:bg-chip/60 hover:text-ink disabled:invisible"
              >
                <ChevronLeft className="size-20" /> {prev?.title ?? 'Previous'}
              </button>

              {status === 'done' ? (
                <span className="flex items-center gap-8 text-body text-orange">
                  <CheckCircle2 className="size-22" /> Completed
                </span>
              ) : status === 'available' ? (
                <PillButton onClick={markComplete} disabled={complete.isPending} className="h-49 px-28 disabled:opacity-60">
                  {complete.isPending ? 'Saving…' : 'Mark as complete'}
                </PillButton>
              ) : (
                <span />
              )}

              <button
                type="button"
                disabled={!next}
                onClick={() => next && navigate(`/modules/${moduleId}/lessons/${next.id}`)}
                className="flex items-center gap-6 rounded-full px-14 py-8 text-body text-subtle hover:bg-chip/60 hover:text-ink disabled:invisible"
              >
                {next?.title ?? 'Next'} <ChevronRight className="size-20" />
              </button>
            </footer>
            {complete.error && <p className="mt-8 text-caption text-flame">{complete.error.message}</p>}
          </div>

          <RissePanel lessonTitle={lesson.title} />
        </div>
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
              You finished <strong className="text-ink">{data.module.title}</strong>. A new star now shines in Your Space —
              it’s yours to keep.
            </p>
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
