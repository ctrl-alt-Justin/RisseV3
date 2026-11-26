import { Check, ChevronDown, Circle, Star, X } from 'lucide-react'
import { useNavigate, useParams } from 'react-router-dom'
import backIcon from '../../assets/figma/lg-back.svg'
import { Avatar } from '../../components/Avatar'
import { duration, pct, ScoreBar, StatTile } from '../../components/mentor/ReportBits'
import { ErrorState, IconButton, LevelTag, LoadingState, SectionLabel } from '../../components/ui'
import { useStudentReport, type ModuleReport, type StageReport } from '../../data/mentorReports'
import { badgeArt } from '../../lib/badges'
import { formatDay } from '../../lib/format'
import { correctText, QUESTION_TYPES } from '../../lib/questions'

/** One progression stage: score, then every question with the student's answer. */
function StageTable({ s }: { s: StageReport }) {
  return (
    <div className="mt-18">
      <div className="flex items-center gap-16">
        <h4 className="w-120 text-body font-bold text-ink">{s.label}</h4>
        {s.cards.length === 0 ? (
          <span className="text-caption text-muted">No questions written for this stage.</span>
        ) : s.answered === 0 ? (
          <span className="text-caption text-muted">Not taken yet · {s.cards.length} questions</span>
        ) : (
          <>
            <ScoreBar
              value={s.score}
              label={`${s.correct}/${s.answered} · ${pct(s.score)}`}
              title={`${s.label}: ${s.correct} of ${s.answered} correct`}
              width="w-200"
            />
            {s.takenAt && <span className="text-caption text-subtle">Taken {formatDay(s.takenAt)}</span>}
            {s.seconds !== null && <span className="text-caption text-subtle">· {duration(s.seconds)} total</span>}
          </>
        )}
      </div>

      {s.answered > 0 && (
        <table className="mt-12 w-full table-fixed text-left">
          <thead>
            <tr className="text-tiny text-subtle">
              <th className="w-36 pb-6 font-normal">#</th>
              <th className="pb-6 font-normal">Question</th>
              <th className="w-[26%] pb-6 font-normal">Their answer</th>
              <th className="w-[26%] pb-6 font-normal">Correct answer</th>
              <th className="w-90 pb-6 font-normal">Time</th>
              <th className="w-48 pb-6 font-normal">
                <span className="sr-only">Result</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {s.cards.map(({ card, response }, i) => (
              <tr key={card.id} className="border-t border-chip align-top">
                <td className="py-10 text-caption text-subtle">{i + 1}</td>
                <td className="py-10 pr-16">
                  <p className="text-tiny text-subtle">{QUESTION_TYPES[card.type].label}</p>
                  <p className="mt-2 text-caption leading-[1.35] text-ink">{card.prompt}</p>
                </td>
                <td className="py-10 pr-16 text-caption leading-[1.35] text-ink">
                  {response ? response.answer : <span className="text-muted">Not answered</span>}
                </td>
                <td className="py-10 pr-16 text-caption leading-[1.35] text-subtle">{correctText(card)}</td>
                <td className="py-10 text-caption text-subtle tabular-nums">
                  {response?.time_ms != null ? duration(response.time_ms / 1000) : '—'}
                </td>
                <td className="py-10">
                  {!response ? (
                    <Circle className="size-18 text-muted" aria-label="Not answered" />
                  ) : response.correct ? (
                    <span className="flex items-center gap-4 text-caption text-[#2e7d32]">
                      <Check className="size-18" aria-hidden /> <span className="sr-only">Correct</span>
                    </span>
                  ) : (
                    <span className="flex items-center gap-4 text-caption text-flame">
                      <X className="size-18" aria-hidden /> <span className="sr-only">Incorrect</span>
                    </span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  )
}

function ModuleSection({ m, open }: { m: ModuleReport; open: boolean }) {
  const total = m.lessons.length
  const status = m.enrollment?.completed_at
    ? `Completed ${formatDay(m.enrollment.completed_at)}`
    : m.enrollment
      ? 'In progress'
      : 'Not enrolled yet'
  return (
    <details open={open} className="group rounded-card border border-chip bg-white px-28 py-20">
      <summary className="flex cursor-pointer list-none items-center gap-16 [&::-webkit-details-marker]:hidden">
        <div className="min-w-0 flex-1">
          <p className="truncate text-heading leading-[1.2] text-ink">{m.module.title}</p>
          <div className="mt-8 flex items-center gap-12">
            <LevelTag level={m.module.level} />
            <span className="text-caption text-subtle">{status}</span>
            {m.starEarnedAt && (
              <span className="flex items-center gap-4 text-caption text-subtle">
                <Star className="size-14 fill-gold text-gold" aria-hidden /> Star earned
              </span>
            )}
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-28">
          <div>
            <p className="mb-4 text-tiny text-subtle">Lessons</p>
            <ScoreBar value={total ? m.lessonsDone / total : null} label={`${m.lessonsDone}/${total}`} />
          </div>
          {m.stages.map((s) => (
            <div key={s.stage}>
              <p className="mb-4 text-tiny text-subtle">{s.label}</p>
              <ScoreBar value={s.score} width="w-90" />
            </div>
          ))}
          <div className="w-80">
            <p className="mb-4 text-tiny text-subtle">Time</p>
            <p className="text-caption text-ink tabular-nums">
              {duration(m.lessonSeconds + m.stages.reduce((n, s) => n + (s.seconds ?? 0), 0))}
            </p>
          </div>
          <ChevronDown className="size-20 text-subtle transition-transform group-open:rotate-180" aria-hidden />
        </div>
      </summary>

      <div className="mt-20 border-t border-chip pt-18">
        <h3 className="text-caption font-bold text-orange">Lessons</h3>
        {total === 0 ? (
          <p className="mt-8 text-caption text-muted">This module has no lessons yet.</p>
        ) : (
          <ol className="mt-10 grid grid-cols-2 gap-x-32 gap-y-8">
            {m.lessons.map(({ lesson, completedAt, seconds }, i) => (
              <li key={lesson.id} className="flex items-center gap-10 text-caption">
                {completedAt ? (
                  <Check className="size-16 shrink-0 text-[#2e7d32]" aria-label="Done" />
                ) : (
                  <Circle className="size-16 shrink-0 text-muted" aria-label="Not done" />
                )}
                <span className={`min-w-0 flex-1 truncate ${completedAt ? 'text-ink' : 'text-subtle'}`}>
                  {i + 1}. {lesson.title}
                </span>
                <span className="shrink-0 text-tiny text-muted tabular-nums">
                  {[seconds > 0 ? duration(seconds) : '', completedAt ? formatDay(completedAt) : '']
                    .filter(Boolean)
                    .join(' · ')}
                </span>
              </li>
            ))}
          </ol>
        )}

        <h3 className="mt-24 text-caption font-bold text-orange">Progression</h3>
        {m.stages.map((s) => (
          <StageTable key={s.stage} s={s} />
        ))}
      </div>
    </details>
  )
}

/** Mentor view of one student: profile, then lessons and progression scores per assigned module. */
export function StudentReport() {
  const { classId = '', studentId = '' } = useParams()
  const navigate = useNavigate()
  const report = useStudentReport(classId, studentId)
  const r = report.data

  const lessonsDone = r?.modules.reduce((n, m) => n + m.lessonsDone, 0) ?? 0
  const lessonsTotal = r?.modules.reduce((n, m) => n + m.lessons.length, 0) ?? 0
  const completed = r?.modules.filter((m) => m.enrollment?.completed_at).length ?? 0
  const studySeconds =
    r?.modules.reduce((n, m) => n + m.lessonSeconds + m.stages.reduce((t, s) => t + (s.seconds ?? 0), 0), 0) ?? 0

  return (
    <div className="relative min-h-full pb-60">
      <IconButton
        icon={backIcon}
        label="Back to class"
        onClick={() => navigate(`/classes/${classId}`)}
        className="absolute top-[57px] -left-[30px] rotate-90"
      />

      {report.isPending ? (
        <div className="pt-150">
          <LoadingState />
        </div>
      ) : report.error ? (
        <div className="pt-150">
          <ErrorState error={report.error} onRetry={() => report.refetch()} />
        </div>
      ) : !r ? (
        <div className="pt-150">
          <ErrorState error={new Error('This student isn’t in any of your classes.')} />
        </div>
      ) : (
        <>
          <header className="flex items-center gap-24 pt-56 pl-10">
            <Avatar
              url={r.profile.avatar_url}
              name={r.profile.full_name || r.profile.email}
              className="size-88 rounded-full text-[3.2rem]"
            />
            <div className="min-w-0">
              <p className="text-body leading-[1.2] font-bold text-orange">Student</p>
              <h1 className="mt-6 truncate font-display text-display leading-none text-ink">
                {r.profile.full_name || 'Unnamed student'}
              </h1>
              <p className="mt-8 text-caption text-subtle">
                {[r.profile.email, r.profile.school, r.profile.grade].filter(Boolean).join(' · ')}
              </p>
            </div>
          </header>

          <div className="mt-32 grid grid-cols-5 gap-20 pl-10">
            <StatTile
              value={`${lessonsDone}/${lessonsTotal}`}
              label="Lessons done"
              hint="Across this class’s modules"
            />
            <StatTile value={`${completed}/${r.modules.length}`} label="Modules completed" />
            <StatTile value={r.starCount} label="Stars earned" hint="All modules" />
            <StatTile value={r.badges.length} label="Badges" />
            <StatTile value={duration(studySeconds)} label="Study time" hint="Active time on lessons and tests" />
          </div>

          {(r.skills.length > 0 || r.badges.length > 0) && (
            <div className="mt-24 flex flex-wrap items-start gap-40 pl-10">
              {r.skills.length > 0 && (
                <div>
                  <p className="text-caption font-bold text-orange">Skills</p>
                  <ul className="mt-10 flex max-w-800 flex-wrap gap-8">
                    {r.skills.map((s) => (
                      <li key={s} className="rounded-full bg-chip/70 px-12 py-4 text-caption text-ink capitalize">
                        {s}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {r.badges.length > 0 && (
                <div>
                  <p className="text-caption font-bold text-orange">Badges</p>
                  <ul className="mt-10 flex flex-wrap gap-14">
                    {r.badges.map(({ badge, earnedAt }) => {
                      const art = badgeArt(badge.id) ?? badge.image_url
                      return (
                        <li key={badge.id} className="flex items-center gap-8" title={`Earned ${formatDay(earnedAt)}`}>
                          {art ? (
                            <img src={art} alt="" className="size-36 object-contain" />
                          ) : (
                            <span className="size-36 rounded-full bg-placeholder" aria-hidden />
                          )}
                          <span className="text-caption text-ink">{badge.name}</span>
                        </li>
                      )
                    })}
                  </ul>
                </div>
              )}
            </div>
          )}

          <section className="mt-40 pl-10">
            <SectionLabel indent="ml-0" count={r.modules.length}>
              Progress by module
            </SectionLabel>
            {r.modules.length === 0 ? (
              <p className="mt-12 text-body text-muted">This class has no assigned modules yet.</p>
            ) : (
              <div className="mt-16 flex flex-col gap-16">
                {r.modules.map((m, i) => (
                  <ModuleSection key={m.module.id} m={m} open={i === 0} />
                ))}
              </div>
            )}
          </section>
        </>
      )}
    </div>
  )
}
