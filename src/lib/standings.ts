import type { RecallCard, RecallResponse } from './database.types'
import { missing, STAGES, type Stage } from './questions'
import type { StarColor } from './stars'

/*
 * Class standings for the mentor's Your Space, read from each class's real
 * progress. Subjects are regions of the sky; each class (section) is a star:
 *
 *   Brightness → share of the class that has mastered its modules
 *                (dim = few students, fully lit = the whole class)
 *   Colour     → the stage most of the class is at
 *   Lines      → join a subject's sections and light up as they finish lessons
 *
 * Per module (moduleStanding), then rolled up per class (classStanding).
 * Where a student is on a module:
 *   learning    → hasn't finished the module's lessons yet (or hasn't started)
 *   recall      → finished the lessons, Recall still to take
 *   application → Recall taken, Application still to take
 *   retention   → every live stage taken (Retention comes next)
 * Stages with no questions are skipped, as on the student side.
 * Mastered = at Retention with a Pass (50%+) or better on each stage taken.
 * Flagged  = a Fail (below 50%) on any stage taken.
 */

export type ClassStage = 'learning' | 'recall' | 'application' | 'retention'

export const CLASS_STAGES: { id: ClassStage; label: string; color: StarColor | 'white'; swatch: string }[] = [
  { id: 'learning', label: 'In lessons', color: 'white', swatch: '#fcfcfc' },
  { id: 'recall', label: 'Recall', color: 'yellow', swatch: '#f7b801' },
  { id: 'application', label: 'Application', color: 'pink', swatch: '#f72585' },
  { id: 'retention', label: 'Retention', color: 'blue', swatch: '#7678ed' },
]
export const classStage = (s: ClassStage) => CLASS_STAGES.find((x) => x.id === s)!

const PASS = 0.5

export type StudentStanding = {
  id: string
  name: string
  started: boolean
  stage: ClassStage
  /** 0–1 per stage taken, null when not taken. */
  recall: number | null
  application: number | null
  mastered: boolean
  flagged: boolean
}

export type Misconception = {
  prompt: string
  stage: Stage
  /** Students who got this question wrong. */
  missed: number
  /** The most common wrong answer and how many gave it. */
  answer: string
  count: number
}

export type ModuleStanding = {
  moduleId: string
  title: string
  students: StudentStanding[]
  /** Share of the class (0–1) that has mastered the module. */
  mastery: number
  /** Share of the class (0–1) that has finished the module's lessons. */
  completed: number
  /** The stage most of the class is at (ties go to the earlier stage). */
  stage: ClassStage
  counts: Record<ClassStage, number>
  misconception: Misconception | null
  hasQuestions: boolean
}

export type StandingsInput = {
  moduleId: string
  title: string
  students: { id: string; name: string }[]
  /** Students who opened (or finished) the module, and who finished it. */
  started: Set<string>
  completed: Set<string>
  cards: RecallCard[]
  responses: Pick<RecallResponse, 'user_id' | 'card_key' | 'stage' | 'correct' | 'answer'>[]
}

export function moduleStanding({ moduleId, title, students, started, completed, cards, responses }: StandingsInput): ModuleStanding {
  const questions = cards.filter((q) => missing(q) === null)
  const live = STAGES.filter((s) => s.ready && questions.some((q) => q.stage === s.id)).map((s) => s.id)
  const byId = new Map(questions.map((q) => [q.id, q]))

  const list = students.map((st): StudentStanding => {
    const mine = responses.filter((r) => r.user_id === st.id && byId.has(r.card_key))
    const score = (stage: Stage) => {
      const rs = mine.filter((r) => r.stage === stage)
      return rs.length ? rs.filter((r) => r.correct).length / rs.length : null
    }
    const recall = score('recall')
    const application = score('application')
    const taken = { recall: recall !== null, application: application !== null } as Record<Stage, boolean>
    const done = completed.has(st.id)
    const next = live.find((s) => !taken[s])
    const stage: ClassStage = !done ? 'learning' : next === 'recall' ? 'recall' : next === 'application' ? 'application' : 'retention'
    const scores = [recall, application].filter((s): s is number => s !== null)
    return {
      id: st.id,
      name: st.name,
      started: started.has(st.id) || done,
      stage,
      recall,
      application,
      mastered: stage === 'retention' && scores.every((s) => s >= PASS),
      flagged: scores.some((s) => s < PASS),
    }
  })

  const counts = { learning: 0, recall: 0, application: 0, retention: 0 } as Record<ClassStage, number>
  for (const s of list) counts[s.stage]++
  const stage = CLASS_STAGES.reduce((best, s) => (counts[s.id] > counts[best] ? s.id : best), 'learning' as ClassStage)

  // Most common misconception: the question the most class members missed, and the wrong answer given most.
  const classIds = new Set(students.map((s) => s.id))
  const wrong = new Map<string, Map<string, { text: string; n: number }>>()
  const missedBy = new Map<string, number>()
  for (const r of responses) {
    if (r.correct || !classIds.has(r.user_id) || !byId.has(r.card_key)) continue
    missedBy.set(r.card_key, (missedBy.get(r.card_key) ?? 0) + 1)
    const key = r.answer.trim().toLowerCase()
    const answers = wrong.get(r.card_key) ?? new Map()
    const prev = answers.get(key)
    answers.set(key, { text: prev?.text ?? r.answer.trim(), n: (prev?.n ?? 0) + 1 })
    wrong.set(r.card_key, answers)
  }
  let misconception: Misconception | null = null
  const top = [...missedBy].sort((a, b) => b[1] - a[1] || (byId.get(a[0])!.position - byId.get(b[0])!.position))[0]
  if (top) {
    const q = byId.get(top[0])!
    const answer = [...wrong.get(top[0])!.values()].sort((a, b) => b.n - a.n)[0]
    misconception = { prompt: q.prompt, stage: q.stage, missed: top[1], answer: answer.text, count: answer.n }
  }

  const n = list.length || 1
  return {
    moduleId,
    title,
    students: list,
    mastery: list.filter((s) => s.mastered).length / n,
    completed: list.filter((s) => s.stage !== 'learning').length / n,
    stage,
    counts,
    misconception,
    hasQuestions: live.length > 0,
  }
}

export type ClassStanding = {
  /** Share (0–1) of student × module pairs mastered / past the lessons. */
  mastery: number
  completed: number
  /** The stage most of the class is at, across its modules (ties go to the earlier stage). */
  stage: ClassStage
  counts: Record<ClassStage, number>
  /** Students below 50% on a stage in any module. */
  flagged: number
}

/** A whole class (one star in the mentor's sky), from the standings of its assigned modules. */
export function classStanding(modules: ModuleStanding[]): ClassStanding {
  const pairs = modules.flatMap((m) => m.students)
  const counts = { learning: 0, recall: 0, application: 0, retention: 0 } as Record<ClassStage, number>
  for (const s of pairs) counts[s.stage]++
  const n = pairs.length || 1
  return {
    mastery: pairs.filter((s) => s.mastered).length / n,
    completed: pairs.filter((s) => s.stage !== 'learning').length / n,
    stage: CLASS_STAGES.reduce((best, s) => (counts[s.id] > counts[best] ? s.id : best), 'learning' as ClassStage),
    counts,
    flagged: new Set(pairs.filter((s) => s.flagged).map((s) => s.id)).size,
  }
}
