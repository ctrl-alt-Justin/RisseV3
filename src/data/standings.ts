import { useQuery } from '@tanstack/react-query'
import type { Class, Enrollment, Module, Profile, RecallCard, RecallResponse } from '../lib/database.types'
import { supabase } from '../lib/supabase'
import { mentorKeys } from './mentor'
import { classStanding, moduleStanding, type ClassStanding, type ModuleStanding } from '../lib/standings'

type Result<T> = { data: T | null; error: { message: string } | null }
function must<T>({ data, error }: Result<T>): T {
  if (error) throw new Error(error.message)
  return data as T
}
const none = <T,>() => Promise.resolve({ data: [] as T[], error: null })

/** One class (section): a star in the mentor's sky. */
export type ClassStar = ClassStanding & {
  id: string
  name: string
  /** The class's subject, or — when none is set — the most common topic of its modules. */
  subject: string
  subjectSet: boolean
  studentCount: number
  moduleCount: number
  modules: ModuleStanding[]
}

export const NO_SUBJECT = 'No subject yet'

export type Standings = {
  /** Subjects (regions of the sky) by name, each with its classes by name — never ranked. */
  subjects: { name: string; classes: ClassStar[] }[]
}

/** Class standings for the mentor's Your Space (see lib/standings.ts). */
export function useClassStandings() {
  return useQuery({
    queryKey: mentorKeys.standings,
    queryFn: async (): Promise<Standings> => {
      const [classesRes, membersRes, assignedRes] = await Promise.all([
        supabase.from('classes').select('id,name,subject'),
        supabase.from('class_members').select('class_id,student_id'),
        supabase.from('class_modules').select('class_id,module_id'),
      ])
      const classes = must<Pick<Class, 'id' | 'name' | 'subject'>[]>(classesRes).sort((a, b) =>
        a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }),
      )
      const members = must<{ class_id: string; student_id: string }[]>(membersRes)
      const assigned = must<{ class_id: string; module_id: string }[]>(assignedRes)
      const studentIds = [...new Set(members.map((m) => m.student_id))]
      const moduleIds = [...new Set(assigned.map((a) => a.module_id))]
      const both = studentIds.length > 0 && moduleIds.length > 0

      const [modulesRes, profilesRes, enrollRes, cardsRes, respRes] = await Promise.all([
        moduleIds.length ? supabase.from('modules').select('id,title,topics').in('id', moduleIds) : none<Pick<Module, 'id' | 'title' | 'topics'>>(),
        studentIds.length ? supabase.from('profiles').select('id,full_name,email').in('id', studentIds) : none<Profile>(),
        both
          ? supabase.from('enrollments').select('user_id,module_id,completed_at').in('user_id', studentIds).in('module_id', moduleIds)
          : none<Enrollment>(),
        moduleIds.length ? supabase.from('recall_cards').select('*').in('module_id', moduleIds) : none<RecallCard>(),
        both
          ? supabase
              .from('recall_responses')
              .select('user_id,module_id,card_key,stage,correct,answer')
              .in('user_id', studentIds)
              .in('module_id', moduleIds)
          : none<RecallResponse>(),
      ])
      // Modules the mentor can no longer see (e.g. unpublished by their author) drop out of the sky.
      const modules = must<Pick<Module, 'id' | 'title' | 'topics'>[]>(modulesRes)
      const title = new Map(modules.map((m) => [m.id, m.title]))
      const topic = new Map(modules.map((m) => [m.id, m.topics?.[0]?.trim() ?? '']))
      const names = new Map(
        must<Pick<Profile, 'id' | 'full_name' | 'email'>[]>(profilesRes).map((p) => [p.id, p.full_name.trim() || p.email || 'Student']),
      )
      const enrollments = must<Pick<Enrollment, 'user_id' | 'module_id' | 'completed_at'>[]>(enrollRes)
      const cards = must<RecallCard[]>(cardsRes)
      const responses = must<Pick<RecallResponse, 'user_id' | 'module_id' | 'card_key' | 'stage' | 'correct' | 'answer'>[]>(respRes)

      const stars = classes.map((cls): ClassStar => {
        const students = members
          .filter((m) => m.class_id === cls.id)
          .map((m) => ({ id: m.student_id, name: names.get(m.student_id) ?? 'Student' }))
          .sort((a, b) => a.name.localeCompare(b.name))
        const mods = assigned.filter((a) => a.class_id === cls.id && title.has(a.module_id)).map((a) => a.module_id)
        const standings = mods.map((id) => {
          const mine = enrollments.filter((e) => e.module_id === id)
          return moduleStanding({
            moduleId: id,
            title: title.get(id)!,
            students,
            started: new Set(mine.map((e) => e.user_id)),
            completed: new Set(mine.filter((e) => e.completed_at).map((e) => e.user_id)),
            cards: cards.filter((c) => c.module_id === id),
            responses: responses.filter((r) => r.module_id === id),
          })
        })
        // No subject set: use the topic most of its modules share.
        const tally = new Map<string, number>()
        for (const id of mods) if (topic.get(id)) tally.set(topic.get(id)!, (tally.get(topic.get(id)!) ?? 0) + 1)
        const guess = [...tally].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0]?.[0]
        const subject = cls.subject.trim()
        return {
          ...classStanding(standings),
          id: cls.id,
          name: cls.name,
          subject: subject || guess || NO_SUBJECT,
          subjectSet: !!subject,
          studentCount: students.length,
          moduleCount: mods.length,
          modules: standings,
        }
      })

      // Group by subject, case-insensitively ("robotics" and "Robotics" are one region).
      const groups = new Map<string, { name: string; classes: ClassStar[] }>()
      for (const c of stars) {
        const key = c.subject.toLowerCase()
        const g = groups.get(key) ?? { name: c.subject, classes: [] }
        g.classes.push(c)
        groups.set(key, g)
      }
      const subjects = [...groups.values()].sort((a, b) =>
        a.name === NO_SUBJECT ? 1 : b.name === NO_SUBJECT ? -1 : a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }),
      )
      return { subjects }
    },
  })
}
