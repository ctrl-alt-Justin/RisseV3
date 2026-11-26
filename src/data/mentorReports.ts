import { useQuery, queryOptions } from '@tanstack/react-query'
import type {
  Badge,
  Enrollment,
  LessonProgress,
  LessonTime,
  Module,
  ModuleLesson,
  Profile,
  RecallCard,
  RecallResponse,
  UserStar,
} from '../lib/database.types'
import { missing, STAGES, type Stage } from '../lib/questions'
import { supabase } from '../lib/supabase'

/*
 * Mentor reports: one student's progress (profile, lessons, progression
 * answers) and a class's data & analysis. RLS only returns rows for students
 * in the signed-in mentor's classes.
 */

type Result<T> = { data: T | null; error: { message: string } | null }
function must<T>({ data, error }: Result<T>): T {
  if (error) throw new Error(error.message)
  return data as T
}
const none = <T>() => Promise.resolve({ data: [] as T[], error: null })

export const reportKeys = {
  student: (classId: string, studentId: string) => ['m', 'report', 'student', classId, studentId] as const,
  class: (classId: string) => ['m', 'report', 'class', classId] as const,
}

/** Stages students can take today (Recall, Application). */
export const LIVE_STAGES = STAGES.filter((s) => s.ready)

/** Share of answers that were right (0–1), or null when nothing was answered. */
const ratio = (right: number, total: number) => (total ? right / total : null)

/** Seconds from a response's timer (null when it was saved before the timer existed). */
const secondsOf = (r: RecallResponse) => (r.time_ms === null || r.time_ms === undefined ? null : r.time_ms / 1000)
const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0)
/** Total timed seconds over responses, or null when none of them were timed. */
function timedSeconds(rows: RecallResponse[]) {
  const t = rows.flatMap((r) => {
    const s = secondsOf(r)
    return s === null ? [] : [s]
  })
  return t.length ? sum(t) : null
}

/** Latest response per (student, card). */
function latestByCard(responses: RecallResponse[]) {
  const out = new Map<string, RecallResponse>()
  for (const r of responses) {
    const key = `${r.user_id}:${r.card_key}`
    const prev = out.get(key)
    if (!prev || r.answered_at >= prev.answered_at) out.set(key, r)
  }
  return out
}

/*
 * Speed: every report takes two round trips. The first gets the class's
 * module ids plus everything that only needs the student / class; the second
 * gets the modules' content and whatever needs their ids. Rows outside the
 * class are filtered out here rather than with a third request.
 */

/** The class's assigned module ids, in assignment order (first round trip). */
const assignedIds = (classId: string) =>
  supabase.from('class_modules').select('module_id').eq('class_id', classId).order('assigned_at')

/** Those modules, their lessons and their progression cards (second round trip). */
function moduleContent(ids: string[]) {
  return Promise.all([
    ids.length ? supabase.from('modules').select('*').in('id', ids) : none<Module>(),
    ids.length ? supabase.from('module_lessons').select('*').in('module_id', ids).order('position') : none<ModuleLesson>(),
    ids.length ? supabase.from('recall_cards').select('*').in('module_id', ids).order('position') : none<RecallCard>(),
  ])
}

/** Modules in assignment order, their lessons, and only the cards students can see. */
function readContent(ids: string[], [mods, lessons, cards]: Awaited<ReturnType<typeof moduleContent>>) {
  const order = new Map(ids.map((id, i) => [id, i]))
  return {
    modules: must<Module[]>(mods).sort((a, b) => (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0)),
    lessons: must<ModuleLesson[]>(lessons),
    // Cards with missing parts are hidden from students, so they're left out of scores too.
    cards: must<RecallCard[]>(cards).filter((c) => missing(c) === null),
  }
}

// ───────────────────────────── One student ─────────────────────────────

export type CardResult = { card: RecallCard; response: RecallResponse | null }
export type StageReport = {
  stage: Stage
  label: string
  cards: CardResult[]
  answered: number
  correct: number
  /** 0–1, or null when not taken. */
  score: number | null
  takenAt: string | null
  /** Active seconds spent on this test (null if not timed). */
  seconds: number | null
}
export type ModuleReport = {
  module: Module
  enrollment: Enrollment | null
  lessons: { lesson: ModuleLesson; completedAt: string | null; seconds: number }[]
  lessonsDone: number
  /** Active seconds on this module's lesson pages. */
  lessonSeconds: number
  starEarnedAt: string | null
  stages: StageReport[]
}
export type StudentReport = {
  profile: Profile
  badges: { badge: Badge; earnedAt: string }[]
  skills: string[]
  starCount: number
  modules: ModuleReport[]
}

/** Query definition, shared by the hook and by hover prefetching. */
export const studentReportQuery = (classId: string, studentId: string) =>
  queryOptions({
    queryKey: reportKeys.student(classId, studentId),
    queryFn: async (): Promise<StudentReport | null> => {
      // Round trip 1: the class's module ids and everything that only needs the student.
      const [profileRes, assigned, enrollments, progress, responses, stars, userBadges, skills, lessonTime, badgeList] =
        await Promise.all([
          supabase.from('profiles').select('*').eq('id', studentId).maybeSingle(),
          assignedIds(classId),
          supabase.from('enrollments').select('*').eq('user_id', studentId),
          supabase.from('lesson_progress').select('*').eq('user_id', studentId),
          supabase.from('recall_responses').select('*').eq('user_id', studentId),
          supabase.from('user_stars').select('*').eq('user_id', studentId),
          supabase.from('user_badges').select('*').eq('user_id', studentId).order('earned_at'),
          supabase.from('user_skills').select('skill').eq('user_id', studentId).order('created_at'),
          supabase.from('lesson_time').select('*').eq('user_id', studentId),
          supabase.from('badges').select('*'),
        ])
      const profile = must<Profile | null>(profileRes)
      if (!profile) return null

      // Round trip 2: the modules' content.
      const ids = must(assigned).map((r) => r.module_id)
      const { modules, lessons, cards } = readContent(ids, await moduleContent(ids))

      const timeOn = new Map(must<LessonTime[]>(lessonTime).map((t) => [t.lesson_id, t.seconds]))
      const earned = must(userBadges)
      const badgeById = new Map(must<Badge[]>(badgeList).map((b) => [b.id, b]))

      const enrollmentBy = new Map(must<Enrollment[]>(enrollments).map((e) => [e.module_id, e]))
      const doneAt = new Map(must<LessonProgress[]>(progress).map((p) => [p.lesson_id, p.completed_at]))
      const latest = latestByCard(must<RecallResponse[]>(responses))
      const starRows = must<UserStar[]>(stars)
      const starBy = new Map(starRows.map((s) => [s.module_id, s.earned_at]))

      return {
        profile,
        badges: earned.flatMap((b) => {
          const badge = badgeById.get(b.badge_id)
          return badge ? [{ badge, earnedAt: b.earned_at }] : []
        }),
        skills: must<{ skill: string }[]>(skills).map((s) => s.skill),
        starCount: starRows.length,
        modules: modules.map((module) => {
          const ls = lessons
            .filter((l) => l.module_id === module.id)
            .map((lesson) => ({
              lesson,
              completedAt: doneAt.get(lesson.id) ?? null,
              seconds: timeOn.get(lesson.id) ?? 0,
            }))
          return {
            module,
            enrollment: enrollmentBy.get(module.id) ?? null,
            lessons: ls,
            lessonsDone: ls.filter((l) => l.completedAt).length,
            lessonSeconds: sum(ls.map((l) => l.seconds)),
            starEarnedAt: starBy.get(module.id) ?? null,
            stages: LIVE_STAGES.map((s): StageReport => {
              const results = cards
                .filter((c) => c.module_id === module.id && c.stage === s.id)
                .map((card) => ({ card, response: latest.get(`${studentId}:${card.id}`) ?? null }))
              const answeredRows = results.flatMap((r) => (r.response ? [r.response] : []))
              const correct = answeredRows.filter((r) => r.correct).length
              return {
                stage: s.id,
                label: s.label,
                cards: results,
                answered: answeredRows.length,
                correct,
                score: ratio(correct, answeredRows.length),
                takenAt: answeredRows.map((r) => r.answered_at).sort().at(-1) ?? null,
                seconds: timedSeconds(answeredRows),
              }
            }),
          }
        }),
      }
    },
  })

export function useStudentReport(classId: string, studentId: string) {
  return useQuery(studentReportQuery(classId, studentId))
}

// ───────────────────────────── Whole class ─────────────────────────────

export type StageScore = { stage: Stage; label: string; score: number | null; taken: number }

export type StudentRow = {
  student: Profile
  lessonsDone: number
  lessonsTotal: number
  modulesCompleted: number
  stars: number
  stages: StageScore[]
  /** Active seconds on lesson pages / in progression tests (null if no timed answers). */
  lessonSeconds: number
  testSeconds: number | null
}
export type ModuleRow = {
  module: Module
  lessonsTotal: number
  enrolled: number
  completed: number
  /** Average share of this module's lessons done, over the class's students (0–1). */
  avgLessons: number | null
  stages: StageScore[]
  /** Average active seconds per student on this module's lessons. */
  avgLessonSeconds: number | null
}
export type QuestionRow = {
  card: RecallCard
  moduleTitle: string
  answered: number
  correct: number
  rate: number | null
  /** Average active seconds students spent on this question (null if not timed). */
  avgSeconds: number | null
}
export type ClassReport = {
  studentCount: number
  students: StudentRow[]
  modules: ModuleRow[]
  /** Questions answered by at least one student, hardest first. */
  questions: QuestionRow[]
  /** Average lesson completion over every student × module (0–1). */
  avgLessons: number | null
  /** Per stage: share of all class answers that were right. */
  stages: StageScore[]
  /** Average active study time per student (lessons + tests), in seconds. */
  avgStudySeconds: number | null
  /** Flat rows for CSV export: one per student × module. */
  exportRows: Record<string, string | number>[]
}

/** Query definition, shared by the hook and by hover prefetching. */
export const classReportQuery = (classId: string) =>
  queryOptions({
    queryKey: reportKeys.class(classId),
    queryFn: async (): Promise<ClassReport> => {
      // Round trip 1: who's in the class and which modules it has.
      const [members, assigned] = await Promise.all([
        supabase.from('class_members').select('student_id').eq('class_id', classId),
        assignedIds(classId),
      ])
      const studentIds = must(members).map((m) => m.student_id)
      const ids = must(assigned).map((r) => r.module_id)
      const any = studentIds.length > 0
      const both = any && ids.length > 0

      // Round trip 2: module content plus the students' rows (by student, or by student and module).
      const [content, profiles, enrollments, progress, responses, stars, lessonTime] = await Promise.all([
        moduleContent(ids),
        any ? supabase.from('profiles').select('*').in('id', studentIds).order('full_name') : none<Profile>(),
        both ? supabase.from('enrollments').select('*').in('user_id', studentIds).in('module_id', ids) : none<Enrollment>(),
        any ? supabase.from('lesson_progress').select('*').in('user_id', studentIds) : none<LessonProgress>(),
        both
          ? supabase.from('recall_responses').select('*').in('user_id', studentIds).in('module_id', ids)
          : none<RecallResponse>(),
        both ? supabase.from('user_stars').select('*').in('user_id', studentIds).in('module_id', ids) : none<UserStar>(),
        any ? supabase.from('lesson_time').select('*').in('user_id', studentIds) : none<LessonTime>(),
      ])
      const { modules, lessons, cards } = readContent(ids, content)
      // Lesson rows came by student, so keep only this class's lessons.
      const classLessons = new Set(lessons.map((l) => l.id))
      const timeRows = must<LessonTime[]>(lessonTime).filter((t) => classLessons.has(t.lesson_id))

      const students = must<Profile[]>(profiles)
      const enrollRows = must<Enrollment[]>(enrollments)
      const progressRows = must<LessonProgress[]>(progress).filter((p) => classLessons.has(p.lesson_id))
      const latest = [...latestByCard(must<RecallResponse[]>(responses)).values()]
      const starRows = must<UserStar[]>(stars)
      const cardById = new Map(cards.map((c) => [c.id, c]))
      // Only answers to cards that still exist and are complete count.
      const answers = latest.filter((r) => cardById.has(r.card_key))
      const lessonModule = new Map(lessons.map((l) => [l.id, l.module_id]))
      const lessonsIn = (moduleId: string) => lessons.filter((l) => l.module_id === moduleId).length

      const stageScores = (rows: RecallResponse[], takenBy: (r: RecallResponse) => string) =>
        LIVE_STAGES.map((s): StageScore => {
          const inStage = rows.filter((r) => cardById.get(r.card_key)?.stage === s.id)
          return {
            stage: s.id,
            label: s.label,
            score: ratio(inStage.filter((r) => r.correct).length, inStage.length),
            taken: new Set(inStage.map(takenBy)).size,
          }
        })

      const studentRows = students.map((student): StudentRow => {
        const mine = answers.filter((r) => r.user_id === student.id)
        return {
          student,
          lessonsDone: progressRows.filter((p) => p.user_id === student.id).length,
          lessonsTotal: lessons.length,
          modulesCompleted: enrollRows.filter((e) => e.user_id === student.id && e.completed_at).length,
          stars: starRows.filter((s) => s.user_id === student.id).length,
          // "taken" = how many modules this student has taken the stage in.
          stages: stageScores(mine, (r) => r.module_id),
          lessonSeconds: sum(timeRows.filter((t) => t.user_id === student.id).map((t) => t.seconds)),
          testSeconds: timedSeconds(mine),
        }
      })

      const moduleRows = modules.map((module): ModuleRow => {
        const total = lessonsIn(module.id)
        const shares = students.map(
          (s) =>
            progressRows.filter((p) => p.user_id === s.id && lessonModule.get(p.lesson_id) === module.id).length /
            Math.max(total, 1),
        )
        return {
          module,
          lessonsTotal: total,
          enrolled: enrollRows.filter((e) => e.module_id === module.id).length,
          completed: enrollRows.filter((e) => e.module_id === module.id && e.completed_at).length,
          avgLessons: total && shares.length ? shares.reduce((a, b) => a + b, 0) / shares.length : null,
          // "taken" = how many students have taken the stage in this module.
          stages: stageScores(
            answers.filter((r) => r.module_id === module.id),
            (r) => r.user_id,
          ),
          avgLessonSeconds: students.length
            ? sum(timeRows.filter((t) => lessonModule.get(t.lesson_id) === module.id).map((t) => t.seconds)) /
              students.length
            : null,
        }
      })

      const titleOf = new Map(modules.map((m) => [m.id, m.title]))
      const questions = cards
        .map((card): QuestionRow => {
          const rows = answers.filter((r) => r.card_key === card.id)
          const correct = rows.filter((r) => r.correct).length
          const timed = rows.flatMap((r) => {
            const s = secondsOf(r)
            return s === null ? [] : [s]
          })
          return {
            avgSeconds: timed.length ? sum(timed) / timed.length : null,
            card,
            moduleTitle: titleOf.get(card.module_id) ?? '',
            answered: rows.length,
            correct,
            rate: ratio(correct, rows.length),
          }
        })
        .filter((q) => q.answered > 0)
        .sort((a, b) => (a.rate ?? 1) - (b.rate ?? 1))

      const allShares = moduleRows.flatMap((m) => (m.avgLessons === null ? [] : [m.avgLessons]))
      const pct = (x: number | null) => (x === null ? '' : Math.round(x * 100))

      const exportRows = students.flatMap((s) =>
        modules.map((m) => {
          const e = enrollRows.find((x) => x.user_id === s.id && x.module_id === m.id)
          const mine = answers.filter((r) => r.user_id === s.id && r.module_id === m.id)
          const row: Record<string, string | number> = {
            Student: s.full_name || '',
            Email: s.email,
            Module: m.title,
            'Lessons done': progressRows.filter((p) => p.user_id === s.id && lessonModule.get(p.lesson_id) === m.id)
              .length,
            'Lessons total': lessonsIn(m.id),
            Enrolled: e ? 'Yes' : 'No',
            Completed: e?.completed_at ? e.completed_at.slice(0, 10) : '',
            'Lesson time (min)': Math.round(
              sum(
                timeRows
                  .filter((t) => t.user_id === s.id && lessonModule.get(t.lesson_id) === m.id)
                  .map((t) => t.seconds),
              ) / 60,
            ),
            'Test time (min)': Math.round((timedSeconds(mine) ?? 0) / 60),
          }
          for (const st of stageScores(mine, (r) => r.module_id)) row[`${st.label} %`] = pct(st.score)
          return row
        }),
      )

      return {
        studentCount: students.length,
        students: studentRows,
        modules: moduleRows,
        questions,
        avgLessons: allShares.length ? allShares.reduce((a, b) => a + b, 0) / allShares.length : null,
        stages: stageScores(answers, (r) => r.user_id),
        avgStudySeconds: studentRows.length
          ? sum(studentRows.map((s) => s.lessonSeconds + (s.testSeconds ?? 0))) / studentRows.length
          : null,
        exportRows,
      }
    },
  })

export function useClassReport(classId: string) {
  return useQuery(classReportQuery(classId))
}

/** Download rows as a CSV file (Excel-friendly). */
export function downloadCsv(filename: string, rows: Record<string, string | number>[]) {
  if (!rows.length) return
  const headers = Object.keys(rows[0])
  const cell = (v: string | number) => {
    const s = String(v)
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
  }
  const csv = [headers.join(','), ...rows.map((r) => headers.map((h) => cell(r[h] ?? '')).join(','))].join('\r\n')
  // BOM so Excel reads accented names correctly.
  const url = URL.createObjectURL(new Blob(['﻿', csv], { type: 'text/csv;charset=utf-8' }))
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  URL.revokeObjectURL(url)
}
