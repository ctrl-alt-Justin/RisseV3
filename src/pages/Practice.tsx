import { Lock, X } from 'lucide-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import bg from '../assets/bg.webp'
import { QuestionPlayer } from '../components/QuestionPlayer'
import { ErrorState, LoadingState } from '../components/ui'
import { useModuleProgress, useSubmitSession, type GradedAnswer } from '../data/recall'
import { useActiveTicker } from '../lib/useActiveTicker'
import {
  answered,
  initialAnswer,
  QUESTION_TYPES,
  STAGES,
  stageLabel,
  summaryOf,
  type Answer,
  type Question,
  type Stage,
} from '../lib/questions'

/*
 * Practise one stage of a star's progression ladder (Recall, Application, …).
 *   RECALL_2 — the test: one card at a time, Back / Next, nothing graded yet.
 *   RECALL_3 — after Submit: the whole session is graded and summarised.
 * Opened from the star popup in Your Space.
 */

const Background = () => (
  <div className="pointer-events-none fixed inset-0 -z-10 bg-night">
    <img src={bg} alt="" className="size-full object-cover" />
  </div>
)

function CloseButton({ className = '' }: { className?: string }) {
  const navigate = useNavigate()
  return (
    <button
      type="button"
      onClick={() => navigate('/')}
      aria-label="Close"
      title="Close"
      className={`flex size-40 shrink-0 items-center justify-center rounded-full text-white hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-white ${className}`}
    >
      <X className="size-30" strokeWidth={2.5} />
    </button>
  )
}

/** The stacked-cards look: two tabs peeking above the white card. */
function CardStack({ children }: { children: ReactNode }) {
  return (
    <div className="relative pt-62">
      <div className="absolute top-0 right-42 left-40 h-80 rounded-t-[4rem] bg-indigo/70 shadow-[0_0_2rem_rgb(0_0_0/0.25)]" aria-hidden />
      <div className="absolute top-32 right-19 left-18 h-80 rounded-t-[4rem] bg-periwinkle" aria-hidden />
      <div className="relative min-h-623 rounded-[4rem] bg-[#fcfcfc] px-70 pt-56 pb-56 shadow-[0_0_2rem_rgb(0_0_0/0.15)]">
        {children}
      </div>
    </div>
  )
}

const pill =
  'h-33 min-w-121 rounded-full px-20 text-body leading-none transition-colors disabled:cursor-not-allowed'

// ─────────────────────────── RECALL_3 · Summary ───────────────────────────

function SummaryItem({ g, n, tone }: { g: GradedAnswer; n: number; tone: 'good' | 'work' }) {
  const { title, detail } = summaryOf(g.question, g.correct)
  return (
    <li className="flex items-start gap-40">
      <div className="min-w-0 flex-1">
        <p className={`text-[2.2rem] leading-[1.25] ${tone === 'good' ? 'text-ink' : 'text-pink'}`}>{title}</p>
        <p className="mt-6 max-w-1000 text-[1.5rem] leading-[1.4] text-subtle">{detail}</p>
      </div>
      <span className="mt-6 shrink-0 text-[1.5rem] text-subtle">
        Card {n} · {QUESTION_TYPES[g.question.type].label}
      </span>
    </li>
  )
}

function Summary({
  stage,
  moduleTitle,
  results,
  next,
}: {
  stage: Stage
  moduleTitle: string
  results: GradedAnswer[]
  next: { stage: Stage; label: string } | null
}) {
  const navigate = useNavigate()
  const { moduleId } = useParams()
  const good = results.map((g, i) => ({ g, n: i + 1 })).filter((x) => x.g.correct)
  const work = results.map((g, i) => ({ g, n: i + 1 })).filter((x) => !x.g.correct)
  const total = results.length

  return (
    <div className="relative flex min-h-full flex-col pr-20 pb-40 pl-7">
      <header className="flex items-start justify-between gap-40 pt-56">
        <div className="min-w-0">
          <h1 className="font-display text-display leading-none text-white">{stageLabel(stage)} Session</h1>
          <p className="mt-14 truncate text-body leading-[1.2] font-bold text-orange">
            {moduleTitle} • {total} {total === 1 ? 'Card' : 'Cards'} Completed
          </p>
        </div>
        <div className="flex items-start gap-40">
          <div className="w-600">
            <div className="flex gap-90">
              <p className="text-white">
                <span className="block text-[2.8rem] leading-none font-bold">
                  {good.length}/{total}
                </span>
                <span className="mt-6 block text-[1.5rem]">Answered Well</span>
              </p>
              <p className="text-pink">
                <span className="block text-[2.8rem] leading-none font-bold">{work.length}</span>
                <span className="mt-6 block text-[1.5rem]">Need More Practice</span>
              </p>
            </div>
            <div
              role="img"
              aria-label={`${good.length} of ${total} answered well`}
              className="mt-18 flex h-10 overflow-hidden rounded-full bg-pink"
            >
              <div className="h-full rounded-full bg-white" style={{ width: `${(good.length / total) * 100}%` }} />
            </div>
          </div>
          <CloseButton className="mt-6" />
        </div>
      </header>

      <section className="mt-56 rounded-[3rem] bg-[#fcfcfc] px-74 pt-48 pb-56 shadow-[0_0_2rem_rgb(0_0_0/0.15)]">
        <h2 className="text-caption font-bold text-periwinkle">What you understood</h2>
        {good.length ? (
          <ul className="mt-28 flex flex-col gap-22">
            {good.map(({ g, n }) => (
              <SummaryItem key={g.question.id} g={g} n={n} tone="good" />
            ))}
          </ul>
        ) : (
          <p className="mt-20 text-[1.5rem] text-subtle">Nothing yet this round. Every attempt helps it stick.</p>
        )}

        {work.length > 0 && (
          <>
            <h2 className="mt-52 text-caption font-bold text-periwinkle">What to strengthen</h2>
            <ul className="mt-28 flex flex-col gap-22">
              {work.map(({ g, n }) => (
                <SummaryItem key={g.question.id} g={g} n={n} tone="work" />
              ))}
            </ul>
          </>
        )}
      </section>

      <div className="mt-26 flex items-center justify-end gap-14">
        <p className="mr-auto text-[1.5rem] text-white">
          {next ? `${stageLabel(stage)} done — ${next.label} is unlocked!` : 'Your star in Your Space now shows these results.'}
        </p>
        <button
          type="button"
          autoFocus={!next}
          onClick={() => navigate('/')}
          className={`${pill} bg-periwinkle text-white hover:bg-periwinkle/85`}
        >
          Back to Your Space
        </button>
        {next && (
          <button
            type="button"
            autoFocus
            onClick={() => navigate(`/practice/${moduleId}/${next.stage}`)}
            className={`${pill} bg-orange text-paper hover:bg-flame`}
          >
            Start {next.label}
          </button>
        )}
      </div>
    </div>
  )
}

// ─────────────────────────── RECALL_2 · The test ───────────────────────────

const isStage = (s: string | undefined): s is Stage => STAGES.some((x) => x.id === s)

function PracticeSession() {
  const { moduleId = '', stage: stageParam } = useParams()
  const stage: Stage = isStage(stageParam) ? stageParam : 'recall'
  const navigate = useNavigate()
  const progress = useModuleProgress(moduleId)
  const submit = useSubmitSession(moduleId)

  const sp = progress.data?.stages.find((s) => s.stage === stage)
  // The stage's questions (taken once), fixed when the test starts.
  const [frozen, setFrozen] = useState<Question[] | null>(null)
  const session = frozen ?? sp?.questions ?? null
  const [index, setIndex] = useState(0)
  const [answers, setAnswers] = useState<Record<string, Answer>>({})

  const q = session?.[index]
  const last = session !== null && index === session.length - 1
  const current = q ? (answers[q.id] ?? initialAnswer(q)) : {}
  const canGo = !!q && answered(q, current)

  // Silent per-question timer for mentors; students never see it.
  const times = useRef<Record<string, number>>({})
  const testing = !!q && !!(sp?.unlocked || frozen) && !submit.data && !submit.isPending
  useActiveTicker((ms) => {
    if (q) times.current[q.id] = (times.current[q.id] ?? 0) + ms
  }, testing)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && navigate('/')
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [navigate])

  const setAnswer = (a: Answer) => {
    if (!q) return
    if (!frozen) setFrozen(session)
    setAnswers((all) => ({ ...all, [q.id]: a }))
  }
  const next = () => {
    if (!canGo || !session) return
    if (!answers[q!.id]) setAnswer(current) // e.g. a Rank kept in its starting order
    if (!last) return setIndex((i) => i + 1)
    submit.mutate(
      session.map((question) => ({
        question,
        answer: answers[question.id] ?? (question.id === q!.id ? current : initialAnswer(question)),
        timeMs: times.current[question.id] ?? 0,
      })),
    )
  }

  if (submit.data && progress.data) {
    const order = progress.data.stages.findIndex((s) => s.stage === stage)
    const following = progress.data.stages.slice(order + 1).find((s) => s.available)
    return (
      <>
        <Background />
        <Summary
          stage={stage}
          moduleTitle={progress.data.moduleTitle}
          results={submit.data}
          next={following ? { stage: following.stage, label: following.label } : null}
        />
      </>
    )
  }

  return (
    <>
      <Background />
      <div className="relative flex min-h-full flex-col pr-20 pb-40 pl-7">
        <header className="pt-56">
          <h1 className="font-display text-display leading-none text-white">{stageLabel(stage)}</h1>
          <p className="mt-14 text-body leading-[1.2] font-bold text-orange">{progress.data?.moduleTitle ?? ' '}</p>
        </header>
        <CloseButton className="absolute top-74 right-23" />

        <div className="mt-33">
          <CardStack>
            {progress.isPending ? (
              <LoadingState />
            ) : progress.error ? (
              <ErrorState error={progress.error} onRetry={() => progress.refetch()} />
            ) : !sp?.available ? (
              <p className="text-[3.3rem] leading-[1.25] text-ink">
                {STAGES.find((s) => s.id === stage)?.ready ? `No ${stageLabel(stage)} questions here yet.` : `${stageLabel(stage)} is coming soon.`}
              </p>
            ) : sp.taken && !frozen ? (
              <div className="flex min-h-511 flex-col items-center justify-center gap-14 text-center">
                <p className="text-[3.3rem] leading-[1.25] text-ink">You’ve already taken {stageLabel(stage)} ✦</p>
                <p className="max-w-680 text-body text-subtle">
                  Each test is taken once, and your result now shows on this module’s star in Your Space.
                </p>
                <div className="mt-14 flex items-center gap-14">
                  {progress.data.current && (
                    <button
                      type="button"
                      onClick={() => navigate(`/practice/${moduleId}/${progress.data.current!.stage}`, { replace: true })}
                      className="h-49 rounded-full bg-orange px-28 text-body text-paper hover:bg-flame"
                    >
                      Go to {progress.data.current.label}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => navigate('/')}
                    className="h-49 rounded-full border border-muted px-24 text-body text-ink hover:bg-chip/60"
                  >
                    Back to Your Space
                  </button>
                </div>
              </div>
            ) : !sp.unlocked && !frozen ? (
              <div className="flex min-h-511 flex-col items-center justify-center gap-14 text-center">
                <Lock className="size-48 text-muted" />
                <p className="text-[3.3rem] leading-[1.25] text-ink">{stageLabel(stage)} is locked</p>
                <p className="text-body text-subtle">Take the stage before it first to unlock it.</p>
                {progress.data.current && (
                  <button
                    type="button"
                    onClick={() => navigate(`/practice/${moduleId}/${progress.data.current!.stage}`, { replace: true })}
                    className="mt-14 h-49 rounded-full bg-orange px-28 text-body text-paper hover:bg-flame"
                  >
                    Go to {progress.data.current.label}
                  </button>
                )}
              </div>
            ) : q ? (
              <form
                key={q.id}
                onSubmit={(e) => {
                  e.preventDefault()
                  next()
                }}
              >
                <p className="text-[1.3rem] leading-[1.2] text-subtle">{QUESTION_TYPES[q.type].label}</p>
                {q.type !== 'fill_blank' && (
                  <h2 id="question" className="mt-14 max-w-1150 text-[3.3rem] leading-[1.25] text-ink">
                    {q.prompt}
                  </h2>
                )}
                <div className={q.type === 'fill_blank' ? 'mt-20' : 'mt-44'}>
                  <QuestionPlayer q={q} answer={current} onAnswer={setAnswer} result={null} />
                </div>
                {submit.error && <p className="mt-20 text-caption text-flame">Couldn’t submit: {submit.error.message}</p>}
                <button type="submit" hidden />
              </form>
            ) : null}
          </CardStack>
        </div>

        {/* Footer */}
        {session && q && (sp?.unlocked || frozen) && (
          <div className="mt-34 flex items-center gap-14">
            <p className="mr-auto text-[1.3rem] text-white">
              {index + 1} of {session.length} {session.length === 1 ? 'Card' : 'Cards'}
            </p>
            {index > 0 && (
              <button type="button" onClick={() => setIndex((i) => i - 1)} className={`${pill} text-white/80 hover:bg-white/15 hover:text-white`}>
                Back
              </button>
            )}
            <button
              type="button"
              onClick={next}
              disabled={!canGo || submit.isPending}
              className={
                last
                  ? `${pill} bg-orange text-paper hover:bg-flame disabled:opacity-40 disabled:hover:bg-orange`
                  : `${pill} border border-white/60 text-white hover:bg-white/15 disabled:border-white/25 disabled:text-white/35 disabled:hover:bg-transparent`
              }
            >
              {submit.isPending ? 'Submitting…' : last ? 'Submit' : 'Next'}
            </button>
          </div>
        )}
      </div>
    </>
  )
}

/** A fresh session for each module + stage. */
export function Practice() {
  const { moduleId, stage } = useParams()
  return <PracticeSession key={`${moduleId}/${stage}`} />
}
