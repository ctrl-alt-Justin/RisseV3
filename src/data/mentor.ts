import { useMutation, useQuery, useQueryClient, queryOptions } from '@tanstack/react-query'
import { useAuth } from '../auth/context'
import type {
  Class,
  Enrollment,
  Module,
  ModuleLesson,
  ModuleRelation,
  ModuleRelationKind,
  Profile,
  RecallCard,
  RichDoc,
} from '../lib/database.types'
import { supabase } from '../lib/supabase'

/*
 * Mentor-side reads and writes. Row Level Security limits a mentor to their
 * own classes/modules and to the students enrolled in their classes.
 */

type Result<T> = { data: T | null; error: { message: string } | null }
function must<T>({ data, error }: Result<T>): T {
  if (error) throw new Error(error.message)
  return data as T
}

export const mentorKeys = {
  classes: ['m', 'classes'] as const,
  class: (id: string) => ['m', 'class', id] as const,
  library: ['m', 'library'] as const,
  module: (id: string) => ['m', 'module', id] as const,
  lessons: (moduleId: string) => ['m', 'lessons', moduleId] as const,
  prereqs: (moduleId: string) => ['m', 'prereqs', moduleId] as const,
  assignable: ['m', 'assignable'] as const,
  relations: ['m', 'relations'] as const,
  standings: ['m', 'standings'] as const,
}

// ───────────────────────────── Classes ─────────────────────────────

export type ClassSummary = Class & { studentCount: number; moduleCount: number }

export function useClasses() {
  return useQuery({
    queryKey: mentorKeys.classes,
    queryFn: async (): Promise<ClassSummary[]> => {
      const [classes, members, mods] = await Promise.all([
        supabase.from('classes').select('*').order('created_at', { ascending: false }),
        supabase.from('class_members').select('class_id'),
        supabase.from('class_modules').select('class_id'),
      ])
      const count = (rows: { class_id: string }[], id: string) => rows.filter((r) => r.class_id === id).length
      const m = must(members)
      const md = must(mods)
      return must(classes).map((c) => ({ ...c, studentCount: count(m, c.id), moduleCount: count(md, c.id) }))
    },
  })
}

export type ClassDetail = {
  cls: Class
  students: Profile[]
  modules: Module[]
  /** Enrollments of these students in these modules, keyed `${studentId}:${moduleId}`. */
  progress: Map<string, Enrollment>
}

/** Query definition, shared by the hook and by hover prefetching. */
export const classDetailQuery = (id: string) =>
  queryOptions({
    queryKey: mentorKeys.class(id),
    queryFn: async (): Promise<ClassDetail | null> => {
      // The class and its member / module lists in one round trip.
      const [clsRes, members, assigned] = await Promise.all([
        supabase.from('classes').select('*').eq('id', id).maybeSingle(),
        supabase.from('class_members').select('student_id').eq('class_id', id).order('added_at'),
        supabase.from('class_modules').select('module_id').eq('class_id', id).order('assigned_at'),
      ])
      const cls = must(clsRes)
      if (!cls) return null
      const studentIds = must(members).map((m) => m.student_id)
      const moduleIds = must(assigned).map((m) => m.module_id)
      const [students, modules, enrollments] = await Promise.all([
        studentIds.length
          ? supabase.from('profiles').select('*').in('id', studentIds).order('full_name')
          : Promise.resolve({ data: [] as Profile[], error: null }),
        moduleIds.length
          ? supabase.from('modules').select('*').in('id', moduleIds)
          : Promise.resolve({ data: [] as Module[], error: null }),
        studentIds.length && moduleIds.length
          ? supabase.from('enrollments').select('*').in('user_id', studentIds).in('module_id', moduleIds)
          : Promise.resolve({ data: [] as Enrollment[], error: null }),
      ])
      const order = new Map(moduleIds.map((m, i) => [m, i]))
      return {
        cls,
        students: must(students),
        modules: must(modules).sort((a, b) => (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0)),
        progress: new Map(must(enrollments).map((e) => [`${e.user_id}:${e.module_id}`, e])),
      }
    },
  })

export function useClassDetail(id: string) {
  return useQuery(classDetailQuery(id))
}

export function useCreateClass() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ name, subject = '' }: { name: string; subject?: string }) =>
      must<Class>(await supabase.from('classes').insert({ name: name.trim(), subject: subject.trim() }).select().single()),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: mentorKeys.classes })
      qc.invalidateQueries({ queryKey: mentorKeys.standings })
    },
  })
}

export function useUpdateClass(id: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (patch: Partial<Pick<Class, 'name' | 'subject' | 'description'>>) =>
      must(await supabase.from('classes').update(patch).eq('id', id)),
    // Show the change straight away (no flash of the old name), and roll back if saving fails.
    onMutate: async (patch) => {
      await Promise.all([
        qc.cancelQueries({ queryKey: mentorKeys.class(id) }),
        qc.cancelQueries({ queryKey: mentorKeys.classes }),
      ])
      const detail = qc.getQueryData<ClassDetail | null>(mentorKeys.class(id))
      const list = qc.getQueryData<ClassSummary[]>(mentorKeys.classes)
      if (detail) qc.setQueryData<ClassDetail>(mentorKeys.class(id), { ...detail, cls: { ...detail.cls, ...patch } })
      if (list) qc.setQueryData<ClassSummary[]>(mentorKeys.classes, list.map((c) => (c.id === id ? { ...c, ...patch } : c)))
      return { detail, list }
    },
    onError: (_err, _patch, ctx) => {
      if (ctx?.detail) qc.setQueryData(mentorKeys.class(id), ctx.detail)
      if (ctx?.list) qc.setQueryData(mentorKeys.classes, ctx.list)
    },
    onSettled: () => {
      qc.invalidateQueries({ queryKey: mentorKeys.standings })
      qc.invalidateQueries({ queryKey: mentorKeys.class(id) })
      qc.invalidateQueries({ queryKey: mentorKeys.classes })
    },
  })
}

export function useDeleteClass() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => must(await supabase.from('classes').delete().eq('id', id)),
    onSuccess: (_data, id) => {
      qc.removeQueries({ queryKey: mentorKeys.class(id) })
      qc.invalidateQueries({ queryKey: mentorKeys.classes })
      qc.invalidateQueries({ queryKey: mentorKeys.standings })
    },
  })
}

function useInvalidateClass(classId: string) {
  const qc = useQueryClient()
  return () => {
    qc.invalidateQueries({ queryKey: mentorKeys.class(classId) })
    qc.invalidateQueries({ queryKey: mentorKeys.classes })
    qc.invalidateQueries({ queryKey: mentorKeys.standings })
  }
}

export function useAddStudent(classId: string) {
  const invalidate = useInvalidateClass(classId)
  return useMutation({
    mutationFn: async (email: string) =>
      must<Profile>(await supabase.rpc('add_student_by_email', { p_class: classId, p_email: email })),
    onSuccess: invalidate,
  })
}

export function useRemoveStudent(classId: string) {
  const invalidate = useInvalidateClass(classId)
  return useMutation({
    mutationFn: async (studentId: string) =>
      must(await supabase.from('class_members').delete().eq('class_id', classId).eq('student_id', studentId)),
    onSuccess: invalidate,
  })
}

export function useAssignModule(classId: string) {
  const invalidate = useInvalidateClass(classId)
  return useMutation({
    mutationFn: async (moduleId: string) =>
      must(await supabase.from('class_modules').insert({ class_id: classId, module_id: moduleId })),
    onSuccess: invalidate,
  })
}

export function useUnassignModule(classId: string) {
  const invalidate = useInvalidateClass(classId)
  return useMutation({
    mutationFn: async (moduleId: string) =>
      must(await supabase.from('class_modules').delete().eq('class_id', classId).eq('module_id', moduleId)),
    onSuccess: invalidate,
  })
}

/** Published modules a mentor can assign: the shared catalog plus their own. */
export function useAssignableModules() {
  return useQuery({
    queryKey: mentorKeys.assignable,
    queryFn: async () =>
      must(await supabase.from('modules').select('*').eq('status', 'published').order('title')),
  })
}

// ───────────────────────────── Library ─────────────────────────────

export function useLibrary() {
  const { user } = useAuth()
  return useQuery({
    queryKey: mentorKeys.library,
    enabled: !!user,
    queryFn: async () =>
      must(
        await supabase.from('modules').select('*').eq('created_by', user!.id).order('updated_at', { ascending: false }),
      ),
  })
}

export function useCreateModule() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async () => must<Module>(await supabase.from('modules').insert({ title: 'Untitled module' }).select().single()),
    onSuccess: () => qc.invalidateQueries({ queryKey: mentorKeys.library }),
  })
}

export function useModule(id: string) {
  return useQuery({
    queryKey: mentorKeys.module(id),
    queryFn: async () => must<Module | null>(await supabase.from('modules').select('*').eq('id', id).maybeSingle()),
  })
}

export type ModulePatch = Partial<
  Pick<Module, 'title' | 'level' | 'topic' | 'topics' | 'skills' | 'badge_id' | 'status'> & { description: RichDoc | null }
>

export function useUpdateModule(id: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (patch: ModulePatch) =>
      must<Module>(await supabase.from('modules').update(patch).eq('id', id).select().single()),
    onSuccess: (mod) => {
      qc.setQueryData(mentorKeys.module(id), mod)
      qc.invalidateQueries({ queryKey: mentorKeys.library })
      qc.invalidateQueries({ queryKey: mentorKeys.assignable })
    },
  })
}

export function useDeleteModule() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => must(await supabase.from('modules').delete().eq('id', id)),
    onSuccess: () => qc.invalidateQueries({ queryKey: mentorKeys.library }),
  })
}

// ─────────────────────── Lessons & prerequisites ───────────────────────

export function useLessons(moduleId: string) {
  return useQuery({
    queryKey: mentorKeys.lessons(moduleId),
    queryFn: async () =>
      must(await supabase.from('module_lessons').select('*').eq('module_id', moduleId).order('position')),
  })
}

export function usePrerequisites(moduleId: string, lessonIds: string[] | undefined) {
  return useQuery({
    queryKey: [...mentorKeys.prereqs(moduleId), lessonIds?.length ?? 0],
    enabled: lessonIds !== undefined,
    queryFn: async () =>
      lessonIds!.length
        ? must(await supabase.from('lesson_prerequisites').select('*').in('lesson_id', lessonIds!))
        : [],
  })
}

function useInvalidateLessons(moduleId: string) {
  const qc = useQueryClient()
  return () => {
    qc.invalidateQueries({ queryKey: mentorKeys.lessons(moduleId) })
    qc.invalidateQueries({ queryKey: mentorKeys.prereqs(moduleId) })
    qc.invalidateQueries({ queryKey: mentorKeys.module(moduleId) })
    qc.invalidateQueries({ queryKey: mentorKeys.library })
  }
}

export function useCreateLesson(moduleId: string) {
  const invalidate = useInvalidateLessons(moduleId)
  return useMutation({
    mutationFn: async (input: { x: number; y: number; position: number }) =>
      must<ModuleLesson>(
        await supabase
          .from('module_lessons')
          .insert({ module_id: moduleId, title: `Lesson ${input.position + 1}`, ...input })
          .select()
          .single(),
      ),
    onSuccess: invalidate,
  })
}

export function useUpdateLesson(moduleId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, ...patch }: Partial<Pick<ModuleLesson, 'title' | 'content' | 'x' | 'y'>> & { id: string }) =>
      must<ModuleLesson>(await supabase.from('module_lessons').update(patch).eq('id', id).select().single()),
    // Optimistic: keep the map/editor responsive while saving.
    onMutate: ({ id, ...patch }) => {
      qc.setQueryData<ModuleLesson[]>(mentorKeys.lessons(moduleId), (prev) =>
        prev?.map((l) => (l.id === id ? { ...l, ...patch } : l)),
      )
    },
    onError: () => qc.invalidateQueries({ queryKey: mentorKeys.lessons(moduleId) }),
  })
}

export function useDeleteLesson(moduleId: string) {
  const invalidate = useInvalidateLessons(moduleId)
  return useMutation({
    mutationFn: async (id: string) => must(await supabase.from('module_lessons').delete().eq('id', id)),
    onSuccess: invalidate,
  })
}

export function useSetPrerequisite(moduleId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ lessonId, requiresId, on }: { lessonId: string; requiresId: string; on: boolean }) => {
      if (on) must(await supabase.from('lesson_prerequisites').insert({ lesson_id: lessonId, requires_id: requiresId }))
      else
        must(
          await supabase
            .from('lesson_prerequisites')
            .delete()
            .eq('lesson_id', lessonId)
            .eq('requires_id', requiresId),
        )
    },
    onSettled: () => qc.invalidateQueries({ queryKey: mentorKeys.prereqs(moduleId) }),
  })
}

// ─────────────────────── Links between modules ───────────────────────

/** Every module link the mentor can see (their own modules' links, plus links into them). */
export function useModuleRelations() {
  return useQuery({
    queryKey: mentorKeys.relations,
    queryFn: async () => must<ModuleRelation[]>(await supabase.from('module_relations').select('*')),
  })
}

/** Link `moduleId` to another module (kind) or remove the link (kind = null). */
export function useSetModuleRelation(moduleId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ otherId, kind }: { otherId: string; kind: ModuleRelationKind | null }) => {
      // A pair has at most one link, stored on whichever side created it.
      must(
        await supabase
          .from('module_relations')
          .delete()
          .or(`and(module_id.eq.${moduleId},other_id.eq.${otherId}),and(module_id.eq.${otherId},other_id.eq.${moduleId})`),
      )
      if (kind)
        must(await supabase.from('module_relations').insert({ module_id: moduleId, other_id: otherId, kind }))
    },
    onSettled: () => qc.invalidateQueries({ queryKey: mentorKeys.relations }),
  })
}

// ──────────────────── Progression questions (recall_cards) ────────────────────

const recallKey = (moduleId: string) => ['m', 'recall', moduleId] as const

export function useRecallCards(moduleId: string) {
  return useQuery({
    queryKey: recallKey(moduleId),
    queryFn: async () =>
      must<RecallCard[]>(await supabase.from('recall_cards').select('*').eq('module_id', moduleId).order('position')),
  })
}

export function useCreateRecallCard(moduleId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: Pick<RecallCard, 'stage' | 'type' | 'data' | 'position'>) =>
      must<RecallCard>(await supabase.from('recall_cards').insert({ module_id: moduleId, ...input }).select().single()),
    onSuccess: () => qc.invalidateQueries({ queryKey: recallKey(moduleId) }),
  })
}

export function useUpdateRecallCard(moduleId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, ...patch }: Partial<Pick<RecallCard, 'prompt' | 'data'>> & { id: string }) =>
      must(await supabase.from('recall_cards').update(patch).eq('id', id)),
    onMutate: ({ id, ...patch }) =>
      qc.setQueryData<RecallCard[]>(recallKey(moduleId), (prev) => prev?.map((c) => (c.id === id ? { ...c, ...patch } : c))),
    onError: () => qc.invalidateQueries({ queryKey: recallKey(moduleId) }),
  })
}

/** Save a new order for one stage's questions (ids in their new order). */
export function useReorderRecallCards(moduleId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (ids: string[]) => {
      const results = await Promise.all(
        ids.map((id, position) => supabase.from('recall_cards').update({ position }).eq('id', id)),
      )
      for (const r of results) must(r)
    },
    // Optimistic: the cards move immediately.
    onMutate: (ids) =>
      qc.setQueryData<RecallCard[]>(recallKey(moduleId), (prev) =>
        prev
          ?.map((c) => (ids.includes(c.id) ? { ...c, position: ids.indexOf(c.id) } : c))
          .sort((a, b) => a.position - b.position),
      ),
    onError: () => qc.invalidateQueries({ queryKey: recallKey(moduleId) }),
  })
}

export function useDeleteRecallCard(moduleId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => must(await supabase.from('recall_cards').delete().eq('id', id)),
    onSuccess: () => qc.invalidateQueries({ queryKey: recallKey(moduleId) }),
  })
}
