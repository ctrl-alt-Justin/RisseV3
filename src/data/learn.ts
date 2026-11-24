import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { Enrollment, LessonPrerequisite, Module, ModuleLesson, UserStar } from '../lib/database.types'
import { supabase } from '../lib/supabase'
import { keys } from './queries'

/*
 * Student learning flow. Everything here is persisted in Supabase:
 * completed lessons (lesson_progress), the resume point (enrollments.last_lesson_id)
 * and earned stars (user_stars, awarded by the database when a module is finished).
 */

type Result<T> = { data: T | null; error: { message: string } | null }
function must<T>({ data, error }: Result<T>): T {
  if (error) throw new Error(error.message)
  return data as T
}

export const learnKeys = {
  module: (id: string) => ['learn', 'module', id] as const,
  stars: ['learn', 'stars'] as const,
}

export type LessonStatus = 'done' | 'available' | 'locked'

export type ModuleDetail = {
  module: Module
  lessons: ModuleLesson[]
  prerequisites: LessonPrerequisite[]
  completed: Set<string>
  enrollment: Enrollment | null
  status: Map<string, LessonStatus>
  /** Where "Continue" should take the student. */
  nextLessonId: string | null
}

export function lessonStatuses(lessons: ModuleLesson[], prerequisites: LessonPrerequisite[], completed: Set<string>) {
  const status = new Map<string, LessonStatus>()
  for (const l of lessons) {
    if (completed.has(l.id)) status.set(l.id, 'done')
    else {
      const reqs = prerequisites.filter((p) => p.lesson_id === l.id)
      status.set(l.id, reqs.every((p) => completed.has(p.requires_id)) ? 'available' : 'locked')
    }
  }
  return status
}

export function useModuleDetail(moduleId: string) {
  return useQuery({
    queryKey: learnKeys.module(moduleId),
    queryFn: async (): Promise<ModuleDetail | null> => {
      const [mod, lessons, enrollment] = await Promise.all([
        supabase.from('modules').select('*').eq('id', moduleId).maybeSingle(),
        supabase.from('module_lessons').select('*').eq('module_id', moduleId).order('position'),
        supabase.from('enrollments').select('*').eq('module_id', moduleId).maybeSingle(),
      ])
      const module = must<Module | null>(mod)
      if (!module) return null
      const list = must(lessons)
      const ids = list.map((l) => l.id)
      const [prereqs, progress] = ids.length
        ? await Promise.all([
            supabase.from('lesson_prerequisites').select('*').in('lesson_id', ids),
            supabase.from('lesson_progress').select('lesson_id').in('lesson_id', ids),
          ])
        : [{ data: [], error: null }, { data: [], error: null }]
      const prerequisites = must<LessonPrerequisite[]>(prereqs)
      const completed = new Set(must<{ lesson_id: string }[]>(progress).map((p) => p.lesson_id))
      const status = lessonStatuses(list, prerequisites, completed)
      const enr = must<Enrollment | null>(enrollment)

      const resume = enr?.last_lesson_id && status.get(enr.last_lesson_id) !== 'done' ? enr.last_lesson_id : null
      const firstOpen = list.find((l) => status.get(l.id) === 'available')?.id ?? null
      return {
        module,
        lessons: list,
        prerequisites,
        completed,
        enrollment: enr,
        status,
        nextLessonId: resume ?? firstOpen,
      }
    },
  })
}

/** Remember the lesson a student opened (also enrolls them). */
export function useOpenLesson(moduleId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (lessonId: string) =>
      must(
        await supabase
          .from('enrollments')
          .upsert(
            { module_id: moduleId, last_lesson_id: lessonId, last_opened_at: new Date().toISOString() },
            { onConflict: 'user_id,module_id' },
          ),
      ),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: learnKeys.module(moduleId) })
      qc.invalidateQueries({ queryKey: keys.enrollments })
    },
  })
}

export function useCompleteLesson(moduleId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (lessonId: string) => must(await supabase.from('lesson_progress').insert({ lesson_id: lessonId })),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: learnKeys.module(moduleId) })
      qc.invalidateQueries({ queryKey: keys.enrollments })
      qc.invalidateQueries({ queryKey: learnKeys.stars })
    },
  })
}

/** Unenroll: resets this student's lessons, progress and star for one module (keeps favorites). */
export function useUnenroll() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (moduleId: string) => must(await supabase.rpc('unenroll_module', { p_module: moduleId })),
    onSuccess: (_data, moduleId) => {
      qc.invalidateQueries({ queryKey: keys.enrollments })
      qc.invalidateQueries({ queryKey: learnKeys.stars })
      qc.invalidateQueries({ queryKey: learnKeys.module(moduleId) })
    },
  })
}

export type EarnedStar = UserStar & { module: Pick<Module, 'id' | 'title' | 'level' | 'step_count'> | null }

/** Stars in Your Space, oldest first (the order they were earned). */
export function useStars() {
  return useQuery({
    queryKey: learnKeys.stars,
    queryFn: async (): Promise<EarnedStar[]> => {
      const stars = must(await supabase.from('user_stars').select('*').order('earned_at'))
      if (!stars.length) return []
      const mods = must(
        await supabase
          .from('modules')
          .select('id,title,level,step_count')
          .in(
            'id',
            stars.map((s) => s.module_id),
          ),
      )
      const byId = new Map(mods.map((m) => [m.id, m]))
      return stars.map((s) => ({ ...s, module: byId.get(s.module_id) ?? null }))
    },
  })
}
