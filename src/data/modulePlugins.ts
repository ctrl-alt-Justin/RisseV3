import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useAuth } from '../auth/context'
import type { ModulePlugin } from '../lib/database.types'
import { supabase } from '../lib/supabase'

export const modulePluginsKey = (moduleId: string) => ['module-plugins', moduleId] as const
const moduleKey = (userId: string | undefined, moduleId: string) => [...modulePluginsKey(moduleId), userId] as const

export function useModulePlugins(moduleId: string, enabled = true) {
  const { user } = useAuth()
  return useQuery({
    queryKey: moduleKey(user?.id, moduleId),
    enabled: Boolean(user && moduleId) && enabled,
    queryFn: async ({ signal }) => {
      const { data, error } = await supabase.from('module_plugins').select('*').eq('module_id', moduleId).abortSignal(signal)
      if (error) throw new Error(error.message)
      return data
    },
  })
}

export function useModulePlugin(moduleId: string, activityId: string) {
  const { user } = useAuth()
  return useQuery({
    queryKey: [...moduleKey(user?.id, moduleId), activityId],
    enabled: Boolean(user && moduleId && activityId),
    staleTime: 0,
    refetchOnMount: 'always',
    refetchOnWindowFocus: false,
    queryFn: async ({ signal }) => {
      const { data, error } = await supabase.from('module_plugins').select('*').eq('module_id', moduleId)
        .eq('id', activityId).abortSignal(signal).maybeSingle()
      if (error) throw new Error(error.message)
      return data
    },
  })
}

type PluginChange =
  | { type: 'add'; plugin: Omit<ModulePlugin, 'id' | 'module_id'> }
  | { type: 'edit'; id: string; guide: string }
  | { type: 'remove'; id: string }

export function useChangeModulePlugin(moduleId: string) {
  const { user } = useAuth()
  const cache = useQueryClient()
  return useMutation({
    mutationFn: async (change: PluginChange) => {
      const response = change.type === 'add'
        ? await supabase.from('module_plugins').insert({ ...change.plugin, module_id: moduleId }).select('*').single()
        : change.type === 'edit'
          ? await supabase.from('module_plugins').update({ guide: change.guide }).eq('module_id', moduleId)
            .eq('id', change.id).select('*').single()
          : await supabase.from('module_plugins').delete().eq('module_id', moduleId).eq('id', change.id).select('*').single()
      if (response.error) throw new Error(response.error.message)
    },
    onSuccess: () => cache.invalidateQueries({ queryKey: moduleKey(user?.id, moduleId) }),
  })
}
