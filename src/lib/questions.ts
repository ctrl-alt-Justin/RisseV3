/*
 * The progression ladder behind each star: Recall → Application → Retention → Mastery.
 * Each stage has its own question types. Questions are written by the mentor
 * and graded automatically.
 */

export type Stage = 'recall' | 'application' | 'retention' | 'mastery'

export const STAGES: { id: Stage; label: string; ready: boolean; blurb: string }[] = [
  { id: 'recall', label: 'Recall', ready: true, blurb: 'Knowledge check' },
  { id: 'application', label: 'Application', ready: true, blurb: 'Use it in context' },
  { id: 'retention', label: 'Retention', ready: false, blurb: 'Coming soon' },
  { id: 'mastery', label: 'Mastery', ready: false, blurb: 'Coming soon' },
]
export const stageLabel = (s: Stage) => STAGES.find((x) => x.id === s)!.label

export type QuestionType = 'multiple_choice' | 'identification' | 'fill_blank' | 'rank' | 'two_tier' | 'whos_right'

export const QUESTION_TYPES: Record<QuestionType, { label: string; stage: Stage; promptLabel: string; promptPlaceholder: string }> = {
  multiple_choice: {
    label: 'Multiple Choice',
    stage: 'recall',
    promptLabel: 'Question',
    promptPlaceholder: 'e.g. Which part reads the signal from a sensor?',
  },
  identification: {
    label: 'Identification',
    stage: 'recall',
    promptLabel: 'Clue',
    promptPlaceholder: 'e.g. The small computer on a robot that runs your code.',
  },
  fill_blank: {
    label: 'Fill in the Blanks',
    stage: 'recall',
    promptLabel: 'Sentence',
    promptPlaceholder: 'e.g. A {{motor driver|H-bridge}} lets a {{microcontroller}} control a motor safely.',
  },
  rank: {
    label: 'Rank from 1–5',
    stage: 'application',
    promptLabel: 'Instruction',
    promptPlaceholder: 'e.g. Put these steps for wiring a sensor in order.',
  },
  two_tier: {
    label: 'Two-tier Multiple Choice',
    stage: 'application',
    promptLabel: 'Question',
    promptPlaceholder: 'e.g. Your robot drifts left when driving straight. What should you adjust first?',
  },
  whos_right: {
    label: 'Who’s Right?',
    stage: 'application',
    promptLabel: 'Situation',
    promptPlaceholder: 'e.g. The team’s line follower keeps missing sharp turns. Who’s right?',
  },
}

export const typesForStage = (stage: Stage) =>
  (Object.keys(QUESTION_TYPES) as QuestionType[]).filter((t) => QUESTION_TYPES[t].stage === stage)

/** Answer key / content for every type; each type uses only its own fields. */
export type QuestionData = {
  /** multiple_choice, two_tier (tier 1) */
  options?: string[]
  correct?: number
  /** identification: accepted answers (any one counts) */
  answers?: string[]
  /** rank: items in the CORRECT order */
  items?: string[]
  /** two_tier (tier 2) */
  reasonPrompt?: string
  reasons?: string[]
  correctReason?: number
  /** whos_right: `correct` is the index of the right claim */
  claims?: { name: string; claim: string }[]
  /** Session summary (all optional): the idea this checks, and what to say when right / missed. */
  concept?: string
  understood?: string
  strengthen?: string
}

export type Question = {
  id: string
  module_id: string
  stage: Stage
  type: QuestionType
  prompt: string
  data: QuestionData
  position: number
}

/** A student's answer, by type. */
export type Answer = {
  choice?: number
  reason?: number
  text?: string
  blanks?: string[]
  /** rank: item indices (into data.items) in the order the student placed them */
  order?: number[]
}

export function defaultData(type: QuestionType): QuestionData {
  switch (type) {
    case 'multiple_choice':
      return { options: ['', '', '', ''], correct: 0 }
    case 'identification':
      return { answers: [] }
    case 'fill_blank':
      return {}
    case 'rank':
      return { items: ['', '', ''] }
    case 'two_tier':
      return {
        options: ['', '', ''],
        correct: 0,
        reasonPrompt: 'Which reason best explains your answer?',
        reasons: ['', '', ''],
        correctReason: 0,
      }
    case 'whos_right':
      return { claims: [{ name: '', claim: '' }, { name: '', claim: '' }], correct: 0 }
  }
}

// ─────────────────────────── Fill in the blanks ───────────────────────────

export type FillPart = { text: string } | { blank: number; accepts: string[] }

/** "A {{motor driver|H-bridge}} lets…" → text and blank parts (alternatives split by |). */
export function parseBlanks(prompt: string): FillPart[] {
  const parts: FillPart[] = []
  let blank = 0
  let last = 0
  for (const m of prompt.matchAll(/\{\{(.*?)\}\}/g)) {
    if (m.index > last) parts.push({ text: prompt.slice(last, m.index) })
    parts.push({ blank: blank++, accepts: m[1].split('|').map((s) => s.trim()).filter(Boolean) })
    last = m.index + m[0].length
  }
  if (last < prompt.length) parts.push({ text: prompt.slice(last) })
  return parts
}

const blanksOf = (prompt: string) =>
  parseBlanks(prompt).filter((p): p is { blank: number; accepts: string[] } => 'blank' in p)

// ──────────────────────────────── Grading ────────────────────────────────

const norm = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()

const filled = (xs: string[] | undefined) => (xs ?? []).filter((x) => x.trim())

/** Is the question complete enough to show students? Returns a reason when not. */
export function missing(q: Pick<Question, 'type' | 'prompt' | 'data'>): string | null {
  const d = q.data
  if (q.type !== 'fill_blank' && !q.prompt.trim()) return `Write the ${QUESTION_TYPES[q.type].promptLabel.toLowerCase()}.`
  switch (q.type) {
    case 'multiple_choice':
      if (filled(d.options).length < 2) return 'Add at least 2 choices.'
      if (!d.options?.[d.correct ?? -1]?.trim()) return 'Mark the correct choice.'
      return null
    case 'identification':
      return filled(d.answers).length ? null : 'Add at least one accepted answer.'
    case 'fill_blank':
      return blanksOf(q.prompt).some((b) => b.accepts.length) ? null : 'Wrap at least one answer in {{ }}.'
    case 'rank':
      return filled(d.items).length >= 2 ? null : 'Add at least 2 items to rank.'
    case 'two_tier':
      if (filled(d.options).length < 2 || !d.options?.[d.correct ?? -1]?.trim()) return 'Tier 1 needs 2+ choices and a correct one.'
      if (filled(d.reasons).length < 2 || !d.reasons?.[d.correctReason ?? -1]?.trim())
        return 'Tier 2 needs 2+ reasons and a correct one.'
      return null
    case 'whos_right': {
      const claims = (d.claims ?? []).filter((c) => c.name.trim() && c.claim.trim())
      if (claims.length < 2) return 'Add at least 2 people with their claims.'
      const right = d.claims?.[d.correct ?? -1]
      return right?.name.trim() && right.claim.trim() ? null : 'Mark who’s right.'
    }
  }
}

/** Non-empty entries with their original indices (so answers keep pointing at the right one). */
export const indexed = (xs: string[] | undefined) =>
  (xs ?? []).map((text, i) => ({ text, i })).filter((x) => x.text.trim())

export function grade(q: Question, a: Answer): boolean {
  const d = q.data
  switch (q.type) {
    case 'multiple_choice':
    case 'whos_right':
      return a.choice === d.correct
    case 'identification':
      return filled(d.answers).some((x) => norm(x) === norm(a.text ?? ''))
    case 'fill_blank':
      return blanksOf(q.prompt).every((b) => b.accepts.some((x) => norm(x) === norm(a.blanks?.[b.blank] ?? '')))
    case 'rank': {
      const want = indexed(d.items).map((x) => x.i)
      return want.length === (a.order?.length ?? 0) && want.every((i, k) => a.order![k] === i)
    }
    case 'two_tier':
      return a.choice === d.correct && a.reason === d.correctReason
  }
}

/** Has the student given a complete answer (enables "Check")? */
export function answered(q: Question, a: Answer): boolean {
  switch (q.type) {
    case 'multiple_choice':
    case 'whos_right':
      return a.choice !== undefined
    case 'identification':
      return !!a.text?.trim()
    case 'fill_blank':
      return blanksOf(q.prompt).every((b) => a.blanks?.[b.blank]?.trim())
    case 'rank':
      return (a.order?.length ?? 0) > 0
    case 'two_tier':
      return a.choice !== undefined && a.reason !== undefined
  }
}

/** The right answer, in words (shown after a wrong answer). */
export function correctText(q: Question): string {
  const d = q.data
  switch (q.type) {
    case 'multiple_choice':
      return d.options?.[d.correct ?? 0] ?? ''
    case 'identification':
      return filled(d.answers).join(' / ')
    case 'fill_blank':
      return blanksOf(q.prompt)
        .map((b) => b.accepts[0])
        .join(', ')
    case 'rank':
      return filled(d.items)
        .map((x, k) => `${k + 1}. ${x}`)
        .join('  ')
    case 'two_tier':
      return `${d.options?.[d.correct ?? 0] ?? ''} — because ${d.reasons?.[d.correctReason ?? 0] ?? ''}`
    case 'whos_right': {
      const c = d.claims?.[d.correct ?? 0]
      return c ? `${c.name}: “${c.claim}”` : ''
    }
  }
}

/** A readable record of the student's answer (saved with the response). */
export function answerText(q: Question, a: Answer): string {
  const d = q.data
  switch (q.type) {
    case 'multiple_choice':
      return d.options?.[a.choice ?? -1] ?? '—'
    case 'whos_right':
      return d.claims?.[a.choice ?? -1]?.name ?? '—'
    case 'identification':
      return a.text?.trim() || '—'
    case 'fill_blank':
      return (a.blanks ?? []).join(', ') || '—'
    case 'rank':
      return (a.order ?? []).map((i, k) => `${k + 1}. ${d.items?.[i] ?? ''}`).join('  ') || '—'
    case 'two_tier':
      return `${d.options?.[a.choice ?? -1] ?? '—'} / ${d.reasons?.[a.reason ?? -1] ?? '—'}`
  }
}

/** Stable shuffle (same order for the same seed), so choices don't jump between renders. */
export function shuffled<T>(xs: T[], seed: string): T[] {
  let h = 2166136261
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619)
  const out = [...xs]
  for (let i = out.length - 1; i > 0; i--) {
    h = Math.imul(h ^ (h >>> 15), 2246822507) >>> 0
    const j = h % (i + 1)
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return out
}

/** The answer a question starts with: empty, except Rank, which starts shuffled (never already right). */
export function initialAnswer(q: Question): Answer {
  if (q.type !== 'rank') return {}
  const items = indexed(q.data.items).map((x) => x.i)
  const s = shuffled(items, q.id)
  return { order: s.length > 1 && s.every((v, k) => v === items[k]) ? [...s.slice(1), s[0]] : s }
}

/** Summary line for a question in the session review (falls back to the question and its answer). */
export function summaryOf(q: Question, correct: boolean): { title: string; detail: string } {
  const d = q.data
  const plain = q.prompt.replace(/\{\{(.*?)\}\}/g, (_, a: string) => a.split('|')[0]).trim()
  const title = d.concept?.trim() || (plain.length > 70 ? `${plain.slice(0, 67)}…` : plain)
  const detail = correct
    ? d.understood?.trim() || 'You answered this one well.'
    : d.strengthen?.trim() || `Review this one. The answer is: ${correctText(q)}`
  return { title, detail }
}
