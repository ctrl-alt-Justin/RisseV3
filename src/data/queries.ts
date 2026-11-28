import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useAuth } from '../auth/context'
import type { Log, Profile, Project } from '../lib/database.types'
import { supabase } from '../lib/supabase'

/*
 * All reads rely on Row Level Security: a signed-in student only ever gets
 * their own rows back, so queries don't need to filter by user id.
 */

type Result<T> = { data: T | null; error: { message: string } | null }

function must<T>({ data, error }: Result<T>): T {
  if (error) throw new Error(error.message)
  return data as T
}

export const keys = {
  profile: ['profile'] as const,
  skills: ['skills'] as const,
  projects: ['projects'] as const,
  logs: ['logs'] as const,
  badges: ['badges'] as const,
  userBadges: ['userBadges'] as const,
  modules: ['modules'] as const,
  enrollments: ['enrollments'] as const,
  favorites: ['favorites'] as const,
}

// ───────────── Profile ─────────────
export function useProfile() {
  const { user } = useAuth()
  return useQuery({
    queryKey: keys.profile,
    enabled: !!user,
    queryFn: async () =>
      must<Profile | null>(await supabase.from('profiles').select('*').eq('id', user!.id).maybeSingle()),
  })
}

export function useUpdateProfile() {
  const qc = useQueryClient()
  const { user } = useAuth()
  return useMutation({
    mutationFn: async (patch: Partial<Pick<Profile, 'full_name' | 'school' | 'grade'>>) =>
      must<Profile>(await supabase.from('profiles').update(patch).eq('id', user!.id).select().single()),
    onSuccess: (profile) => qc.setQueryData(keys.profile, profile),
  })
}

export function useSkills() {
  return useQuery({
    queryKey: keys.skills,
    queryFn: async () => must(await supabase.from('user_skills').select('*').order('created_at')),
  })
}

// ───────────── Projects & logs ─────────────
export function useProjects() {
  return useQuery({
    queryKey: keys.projects,
    queryFn: async () => must(await supabase.from('projects').select('*').order('created_at', { ascending: false })),
  })
}

/** Create a project (e.g. from Ask Risse's project picker); resolves with the new project. */
export function useCreateProject() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (name: string) => must<Project>(await supabase.from('projects').insert({ name: name.trim() }).select().single()),
    onSuccess: () => qc.invalidateQueries({ queryKey: keys.projects }),
  })
}

/** Pin / archive / feature a project. */
export function useUpdateProject() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({
      id,
      patch,
    }: {
      id: string
      patch: Partial<Pick<Project, 'name' | 'pinned' | 'archived' | 'featured'>>
    }) => must<Project>(await supabase.from('projects').update(patch).eq('id', id).select().single()),
    onSuccess: () => qc.invalidateQueries({ queryKey: keys.projects }),
  })
}

/** Delete a project. Its logs stay, just without a project. */
export function useDeleteProject() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      must(await supabase.from('projects').delete().eq('id', id))
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: keys.projects })
      qc.invalidateQueries({ queryKey: keys.logs })
    },
  })
}

export function useLogs() {
  return useQuery({
    queryKey: keys.logs,
    queryFn: async () => must(await supabase.from('logs').select('*').order('created_at', { ascending: false })),
  })
}

export function useCreateLog() {
  const qc = useQueryClient()
  return useMutation({
    /** `title` is optional; without one it's derived from the question. */
    mutationFn: async (input: { question: string; projectId: string | null; title?: string }) => {
      const question = input.question.trim()
      const title = input.title?.trim() || titleFrom(question)
      return must<Log>(
        await supabase
          .from('logs')
          .insert({ title, question, project_id: input.projectId })
          .select()
          .single(),
      )
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: keys.logs }),
  })
}

/** Rename, move, pin, or archive a log. */
export function useUpdateLog() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, patch }: { id: string; patch: Partial<Pick<Log, 'title' | 'project_id' | 'pinned' | 'archived'>> }) =>
      must<Log>(await supabase.from('logs').update(patch).eq('id', id).select().single()),
    onSuccess: () => qc.invalidateQueries({ queryKey: keys.logs }),
  })
}

export function useDeleteLog() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      must(await supabase.from('logs').delete().eq('id', id))
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: keys.logs }),
  })
}

/** A short title from the question: first sentence, capped at 60 characters. */
function titleFrom(question: string) {
  const first = question.split(/(?<=[?.!])\s/)[0]
  return first.length > 60 ? `${first.slice(0, 57).trimEnd()}…` : first
}

// ───────────── Badges ─────────────
export function useBadges() {
  return useQuery({
    queryKey: keys.badges,
    staleTime: Infinity,
    queryFn: async () => must(await supabase.from('badges').select('*')),
  })
}

export function useUserBadges() {
  return useQuery({
    queryKey: keys.userBadges,
    queryFn: async () => must(await supabase.from('user_badges').select('*').order('earned_at')),
  })
}

// ───────────── Modules ─────────────
export function useModules() {
  return useQuery({
    queryKey: keys.modules,
    staleTime: Infinity,
    queryFn: async () => must(await supabase.from('modules').select('*').order('sort_order')),
  })
}

export function useEnrollments() {
  return useQuery({
    queryKey: keys.enrollments,
    queryFn: async () => must(await supabase.from('enrollments').select('*').order('enrolled_at')),
  })
}

export function useEnroll() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (moduleId: string) =>
      must(await supabase.from('enrollments').insert({ module_id: moduleId }).select().single()),
    onSuccess: () => qc.invalidateQueries({ queryKey: keys.enrollments }),
  })
}

export function useFavorites() {
  return useQuery({
    queryKey: keys.favorites,
    queryFn: async () => must(await supabase.from('module_favorites').select('*')),
  })
}

export function useToggleFavorite() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ moduleId, favorite }: { moduleId: string; favorite: boolean }) => {
      if (favorite) must(await supabase.from('module_favorites').insert({ module_id: moduleId }))
      else must(await supabase.from('module_favorites').delete().eq('module_id', moduleId))
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: keys.favorites }),
  })
}

// ───────────── Demo data ─────────────
export function useLoadDemoData() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async () => must(await supabase.rpc('load_demo_data')),
    onSuccess: () => qc.invalidateQueries(),
  })
}

export async function signOut() {
  const { error } = await supabase.auth.signOut()
  if (error) throw error
}
