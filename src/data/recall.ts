import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { RecallCard, RecallResponse } from '../lib/database.types'
import { answerText, grade, missing, STAGES, type Answer, type Question, type Stage } from '../lib/questions'
import type { StageScores } from '../lib/mastery'
import { supabase } from '../lib/supabase'

/*
 * The progression checker behind each star in Your Space.
 * Each stage is a one-time test: the student takes it once, it's graded, and
 * the score sets the star's look (Recall → colour, Application → size; see
 * lib/mastery.ts). Taking a stage unlocks the next one, whatever the score.
 * Unenrolling from the module clears the answers so it can be taken again.
 */

type Result<T> = { data: T | null; error: { message: string } | null }
function must<T>({ data, error }: Result<T>): T {
  if (error) throw new Error(error.message)
  return data as T
}

export const progressKeys = {
  module: (moduleId: string) => ['progress', moduleId] as const,
  scores: ['progress-scores'] as const,
}

export type StageProgress = {
  stage: Stage
  label: string
  /** Has questions students can take (ready stage, at least one complete question). */
  available: boolean
  /** Every earlier stage with questions has been taken. */
  unlocked: boolean
  /** Already taken (once only). */
  taken: boolean
  questions: Question[]
}

export type ModuleProgress = {
  moduleTitle: string
  stages: StageProgress[]
  /** The stage to take next, or null when every stage has been taken. */
  current: StageProgress | null
}

export function useModuleProgress(moduleId: string | null) {
  return useQuery({
    queryKey: progressKeys.module(moduleId ?? ''),
    enabled: !!moduleId,
    queryFn: async (): Promise<ModuleProgress> => {
      const id = moduleId!
      const [mod, cards, responses] = await Promise.all([
        supabase.from('modules').select('title').eq('id', id).maybeSingle(),
        supabase.from('recall_cards').select('*').eq('module_id', id).order('position'),
        supabase.from('recall_responses').select('stage').eq('module_id', id),
      ])
      const questions = must<RecallCard[]>(cards).filter((q) => missing(q) === null)
      const takenStages = new Set(must<Pick<RecallResponse, 'stage'>[]>(responses).map((r) => r.stage))

      let open = true // every earlier available stage has been taken
      const stages = STAGES.map((s): StageProgress => {
        const qs = questions.filter((q) => q.stage === s.id)
        const available = s.ready && qs.length > 0
        const taken = available && takenStages.has(s.id)
        const unlocked = available && open
        if (available && !taken) open = false
        return { stage: s.id, label: s.label, available, unlocked, taken, questions: qs }
      })
      const current = stages.find((s) => s.unlocked && !s.taken) ?? null
      return { moduleTitle: must<{ title: string } | null>(mod)?.title ?? 'This module', stages, current }
    },
  })
}

export type GradedAnswer = { question: Question; answer: Answer; correct: boolean }

/** Grade a stage's test at the end and save every answer (once per stage); resolves with the results in order. */
export function useSubmitSession(moduleId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (items: { question: Question; answer: Answer }[]): Promise<GradedAnswer[]> => {
      const graded = items.map((x) => ({ ...x, correct: grade(x.question, x.answer) }))
      const saved = await supabase.from('recall_responses').insert(
          graded.map(({ question, answer, correct }) => ({
            module_id: moduleId,
            card_key: question.id,
            stage: question.stage,
            correct,
            response: answer,
            answer: answerText(question, answer),
          })),
        )
      if (saved.error)
        throw new Error(
          saved.error.code === '23505' ? 'You’ve already taken this test. Your first result is the one that counts.' : saved.error.message,
        )
      return graded
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: progressKeys.module(moduleId) })
      qc.invalidateQueries({ queryKey: progressKeys.scores })
    },
  })
}


/**
 * Recall and Application scores (0–1) behind each star: the share of the stage's
 * questions whose LATEST answer was right, among the questions the student has
 * been tested on. null = that stage hasn't been tested yet.
 */
export function useStarScores(moduleIds: string[] | undefined) {
  return useQuery({
    queryKey: [...progressKeys.scores, moduleIds ?? []] as const,
    enabled: moduleIds !== undefined,
    queryFn: async (): Promise<Map<string, StageScores>> => {
      const out = new Map<string, StageScores>()
      if (!moduleIds!.length) return out
      const [cards, responses] = await Promise.all([
        supabase.from('recall_cards').select('*').in('module_id', moduleIds!),
        supabase.from('recall_responses').select('card_key,correct,answered_at').in('module_id', moduleIds!),
      ])
      const latest = new Map<string, { correct: boolean; at: number }>()
      for (const r of must<Pick<RecallResponse, 'card_key' | 'correct' | 'answered_at'>[]>(responses)) {
        const at = Date.parse(r.answered_at)
        const prev = latest.get(r.card_key)
        if (!prev || at >= prev.at) latest.set(r.card_key, { correct: r.correct, at })
      }
      const questions = must<RecallCard[]>(cards).filter((q) => missing(q) === null)
      const score = (moduleId: string, stage: 'recall' | 'application') => {
        const tested = questions.filter((q) => q.module_id === moduleId && q.stage === stage && latest.has(q.id))
        return tested.length ? tested.filter((q) => latest.get(q.id)!.correct).length / tested.length : null
      }
      for (const id of moduleIds!) out.set(id, { recall: score(id, 'recall'), application: score(id, 'application') })
      return out
    },
  })
}
