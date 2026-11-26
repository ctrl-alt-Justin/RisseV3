import { Download } from 'lucide-react'
import { useNavigate, useParams } from 'react-router-dom'
import backIcon from '../../assets/figma/lg-back.svg'
import { Avatar } from '../../components/Avatar'
import { duration, pct, ScoreBar, StatTile } from '../../components/mentor/ReportBits'
import { ErrorState, IconButton, LevelTag, LoadingState, SectionLabel } from '../../components/ui'
import { useClassDetail } from '../../data/mentor'
import { downloadCsv, LIVE_STAGES, studentReportQuery, useClassReport } from '../../data/mentorReports'
import { usePrefetch } from '../../lib/usePrefetch'
import { QUESTION_TYPES } from '../../lib/questions'

const th = 'pb-10 text-tiny font-normal text-subtle'
const td = 'border-t border-chip py-12'

/** A class's data & analysis: headline numbers, then by module, by student, and hardest questions. */
export function ClassInsights() {
  const { classId = '' } = useParams()
  const navigate = useNavigate()
  const detail = useClassDetail(classId)
  const report = useClassReport(classId)
  const prefetch = usePrefetch()
  const r = report.data
  const name = detail.data?.cls.name ?? 'Class'

  return (
    <div className="relative min-h-full pb-60">
      <IconButton
        icon={backIcon}
        label="Back to class"
        onClick={() => navigate(`/classes/${classId}`)}
        className="absolute top-[57px] -left-[30px] rotate-90"
      />

      <header className="flex items-start justify-between gap-24 pt-48 pl-10">
        <div className="min-w-0">
          <p className="truncate text-body leading-[1.2] font-bold text-orange">{name}</p>
          <h1 className="mt-8 font-display text-display leading-none text-ink">Data &amp; analysis</h1>
        </div>
        <button
          type="button"
          disabled={!r?.exportRows.length}
          onClick={() => r && downloadCsv(`${name.replace(/[^\w-]+/g, '_')}_progress.csv`, r.exportRows)}
          className="mt-14 mr-8 flex h-44 items-center gap-8 rounded-full border border-muted px-18 text-body text-ink hover:bg-chip/60 disabled:opacity-40"
        >
          <Download className="size-18" aria-hidden /> Export CSV
        </button>
      </header>

      {report.isPending ? (
        <div className="pt-40">
          <LoadingState />
        </div>
      ) : report.error ? (
        <div className="pt-40">
          <ErrorState error={report.error} onRetry={() => report.refetch()} />
        </div>
      ) : !r ? null : r.studentCount === 0 || r.modules.length === 0 ? (
        <p className="mt-40 ml-10 text-body text-muted">
          {r.studentCount === 0 ? 'Add students to this class' : 'Assign modules to this class'} to see its data here.
        </p>
      ) : (
        <div className="pl-10">
          {/* Headline numbers */}
          <div className="mt-32 grid grid-cols-5 gap-20">
            <StatTile value={r.studentCount} label="Students" hint={`${r.modules.length} assigned modules`} />
            <StatTile value={pct(r.avgLessons)} label="Average lesson completion" />
            <StatTile
              value={duration(r.avgStudySeconds)}
              label="Average study time"
              hint="Per student · lessons + tests"
            />
            {r.stages.map((s) => (
              <StatTile
                key={s.stage}
                value={pct(s.score)}
                label={`${s.label} · answers correct`}
                hint={`${s.taken} of ${r.studentCount} students have taken it`}
              />
            ))}
          </div>

          {/* By module */}
          <section className="mt-44">
            <SectionLabel indent="ml-0">By module</SectionLabel>
            <table className="mt-14 w-full text-left">
              <thead>
                <tr>
                  <th className={th}>Module</th>
                  <th className={th}>Enrolled</th>
                  <th className={th}>Completed</th>
                  <th className={th}>Average lessons done</th>
                  <th className={th}>Avg. lesson time</th>
                  {LIVE_STAGES.map((s) => (
                    <th key={s.id} className={th}>
                      {s.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {r.modules.map((m) => (
                  <tr key={m.module.id}>
                    <td className={`${td} pr-20`}>
                      <p className="text-body text-ink">{m.module.title}</p>
                      <div className="mt-4 flex items-center gap-8">
                        <LevelTag level={m.module.level} />
                        <span className="text-tiny text-subtle">{m.lessonsTotal} lessons</span>
                      </div>
                    </td>
                    <td className={`${td} text-body text-ink tabular-nums`}>
                      {m.enrolled}/{r.studentCount}
                    </td>
                    <td className={`${td} text-body text-ink tabular-nums`}>
                      {m.completed}/{r.studentCount}
                    </td>
                    <td className={td}>
                      <ScoreBar value={m.avgLessons} title={`${m.module.title}: ${pct(m.avgLessons)} of lessons done on average`} />
                    </td>
                    <td className={`${td} text-body text-ink tabular-nums`}>{duration(m.avgLessonSeconds)}</td>
                    {m.stages.map((s) => (
                      <td key={s.stage} className={td}>
                        <ScoreBar value={s.score} width="w-100" title={`${s.label}: ${pct(s.score)} correct · ${s.taken} students took it`} />
                        <p className="mt-4 text-tiny text-muted">{s.taken} taken</p>
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </section>

          {/* By student */}
          <section className="mt-44">
            <SectionLabel indent="ml-0" count={r.students.length}>
              By student
            </SectionLabel>
            <table className="mt-14 w-full text-left">
              <thead>
                <tr>
                  <th className={th}>Student</th>
                  <th className={th}>Lessons done</th>
                  <th className={th}>Modules completed</th>
                  <th className={th}>Stars</th>
                  <th className={th}>Lesson time</th>
                  <th className={th}>Test time</th>
                  {LIVE_STAGES.map((s) => (
                    <th key={s.id} className={th}>
                      {s.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {r.students.map((s) => (
                  <tr
                    key={s.student.id}
                    onClick={() => navigate(`/classes/${classId}/students/${s.student.id}`)}
                    {...prefetch(() => studentReportQuery(classId, s.student.id))}
                    className="cursor-pointer transition-colors hover:bg-chip/40"
                  >
                    <td className={`${td} pr-20`}>
                      <div className="flex items-center gap-12">
                        <Avatar
                          url={s.student.avatar_url}
                          name={s.student.full_name || s.student.email}
                          className="size-32 rounded-full text-caption"
                        />
                        {/* A real link too, so the row works from the keyboard. */}
                        <a
                          href={`/classes/${classId}/students/${s.student.id}`}
                          onClick={(e) => {
                            e.preventDefault()
                            e.stopPropagation() // the row navigates too
                            navigate(`/classes/${classId}/students/${s.student.id}`)
                          }}
                          className="truncate text-body text-ink hover:text-orange"
                        >
                          {s.student.full_name || s.student.email}
                        </a>
                      </div>
                    </td>
                    <td className={td}>
                      <ScoreBar
                        value={s.lessonsTotal ? s.lessonsDone / s.lessonsTotal : null}
                        label={`${s.lessonsDone}/${s.lessonsTotal}`}
                      />
                    </td>
                    <td className={`${td} text-body text-ink tabular-nums`}>
                      {s.modulesCompleted}/{r.modules.length}
                    </td>
                    <td className={`${td} text-body text-ink tabular-nums`}>{s.stars}</td>
                    <td className={`${td} text-body text-ink tabular-nums`}>{duration(s.lessonSeconds)}</td>
                    <td className={`${td} text-body text-ink tabular-nums`}>{duration(s.testSeconds)}</td>
                    {s.stages.map((st) => (
                      <td key={st.stage} className={td}>
                        <ScoreBar value={st.score} width="w-100" title={`${st.label}: ${pct(st.score)} correct`} />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </section>

          {/* Hardest questions */}
          <section className="mt-44">
            <SectionLabel indent="ml-0">Hardest questions</SectionLabel>
            <p className="mt-6 text-caption text-subtle">Share of students who answered correctly, lowest first.</p>
            {r.questions.length === 0 ? (
              <p className="mt-12 text-body text-muted">No progression answers yet.</p>
            ) : (
              <table className="mt-14 w-full table-fixed text-left">
                <thead>
                  <tr>
                    <th className={th}>Question</th>
                    <th className={`${th} w-[22%]`}>Module</th>
                    <th className={`${th} w-120`}>Stage</th>
                    <th className={`${th} w-260`}>Correct</th>
                    <th className={`${th} w-110`}>Avg. time</th>
                  </tr>
                </thead>
                <tbody>
                  {r.questions.slice(0, 10).map((q) => (
                    <tr key={q.card.id}>
                      <td className={`${td} pr-20`}>
                        <p className="text-tiny text-subtle">{QUESTION_TYPES[q.card.type].label}</p>
                        <p className="mt-2 line-clamp-2 text-caption text-ink">{q.card.prompt}</p>
                      </td>
                      <td className={`${td} pr-16 text-caption text-subtle`}>{q.moduleTitle}</td>
                      <td className={`${td} text-caption text-subtle capitalize`}>{q.card.stage}</td>
                      <td className={td}>
                        <ScoreBar
                          value={q.rate}
                          label={`${q.correct}/${q.answered} · ${pct(q.rate)}`}
                          title={`${q.correct} of ${q.answered} students correct`}
                        />
                      </td>
                      <td className={`${td} text-caption text-ink tabular-nums`}>{duration(q.avgSeconds)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>
        </div>
      )}
    </div>
  )
}
