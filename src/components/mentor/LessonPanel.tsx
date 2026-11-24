import { Check, Lock, Trash2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useDeleteLesson, useSetPrerequisite, useUpdateLesson } from '../../data/mentor'
import type { LessonPrerequisite, ModuleLesson, RichDoc } from '../../lib/database.types'
import { useDebouncedPatch } from '../../lib/useDebouncedPatch'
import { RichTextEditor } from '../RichTextEditor'
import { SectionLabel } from '../ui'

type Props = {
  moduleId: string
  lesson: ModuleLesson
  index: number
  lessons: ModuleLesson[]
  prerequisites: LessonPrerequisite[]
  onDeleted: () => void
}

/** Every lesson that (directly or indirectly) requires `id` — none of these may become its prerequisite. */
function downstreamOf(id: string, prerequisites: LessonPrerequisite[]) {
  const unlocks = new Map<string, string[]>()
  for (const p of prerequisites) unlocks.set(p.requires_id, [...(unlocks.get(p.requires_id) ?? []), p.lesson_id])
  const seen = new Set<string>()
  const stack = [id]
  while (stack.length) {
    for (const next of unlocks.get(stack.pop()!) ?? []) {
      if (!seen.has(next)) {
        seen.add(next)
        stack.push(next)
      }
    }
  }
  return seen
}

export function LessonPanel({ moduleId, lesson, index, lessons, prerequisites, onDeleted }: Props) {
  const update = useUpdateLesson(moduleId)
  const setPrereq = useSetPrerequisite(moduleId)
  const del = useDeleteLesson(moduleId)
  const [title, setTitle] = useState(lesson.title)
  const { queue: save } = useDebouncedPatch<{ title?: string; content?: RichDoc }>((patch) =>
    update.mutate({ id: lesson.id, ...patch }),
  )

  const required = useMemo(
    () => new Set(prerequisites.filter((p) => p.lesson_id === lesson.id).map((p) => p.requires_id)),
    [prerequisites, lesson.id],
  )
  const blocked = useMemo(() => downstreamOf(lesson.id, prerequisites), [lesson.id, prerequisites])
  const others = lessons.filter((l) => l.id !== lesson.id)

  return (
    <section aria-label={`Lesson ${index + 1}`} className="rounded-card border-2 border-orange/60 bg-white p-28 shadow-glow">
      <div className="flex items-center gap-16">
        <span className="flex size-44 shrink-0 items-center justify-center rounded-full bg-gold text-body font-bold text-paper">
          {index + 1}
        </span>
        <label className="sr-only" htmlFor={`lesson-title-${lesson.id}`}>
          Lesson title
        </label>
        <input
          id={`lesson-title-${lesson.id}`}
          value={title}
          onChange={(e) => {
            setTitle(e.target.value)
            if (e.target.value.trim()) save({ title: e.target.value.trim() })
          }}
          placeholder="Lesson title"
          className="min-w-0 flex-1 border-b border-transparent bg-transparent pb-4 text-name font-bold text-ink outline-none hover:border-chip focus:border-orange"
        />
        <button
          type="button"
          disabled={del.isPending}
          onClick={() => {
            if (window.confirm(`Delete “${lesson.title}”? Its content and student progress for it will be removed.`))
              del.mutate(lesson.id, { onSuccess: onDeleted })
          }}
          className="flex items-center gap-8 rounded-full px-14 py-8 text-body text-subtle hover:bg-chip/60 hover:text-flame"
        >
          <Trash2 className="size-18" /> Delete lesson
        </button>
      </div>

      <div className="mt-24">
        <SectionLabel>Prerequisites</SectionLabel>
        <p className="mt-6 ml-28 text-caption text-subtle">
          Students must complete the selected lessons before this one unlocks.
        </p>
        {others.length === 0 ? (
          <p className="mt-12 ml-28 text-body text-muted">Add more lessons to set prerequisites.</p>
        ) : (
          <ul className="mt-12 ml-28 flex flex-wrap gap-10">
            {others.map((o) => {
              const on = required.has(o.id)
              const disabled = !on && blocked.has(o.id)
              const n = lessons.findIndex((l) => l.id === o.id) + 1
              return (
                <li key={o.id}>
                  <button
                    type="button"
                    aria-pressed={on}
                    disabled={disabled || setPrereq.isPending}
                    title={disabled ? `“${o.title}” already depends on this lesson` : undefined}
                    onClick={() => setPrereq.mutate({ lessonId: lesson.id, requiresId: o.id, on: !on })}
                    className={`flex h-36 items-center gap-8 rounded-full border px-14 text-caption transition-colors disabled:cursor-not-allowed ${
                      on
                        ? 'border-orange bg-orange text-paper'
                        : disabled
                          ? 'border-chip text-muted'
                          : 'border-muted text-ink hover:border-orange'
                    }`}
                  >
                    {on ? <Check className="size-14" /> : disabled ? <Lock className="size-14" /> : null}
                    {n}. {o.title}
                  </button>
                </li>
              )
            })}
          </ul>
        )}
        {setPrereq.error && <p className="mt-8 ml-28 text-caption text-flame">{setPrereq.error.message}</p>}
      </div>

      <div className="mt-24">
        <SectionLabel>Lesson content</SectionLabel>
        <div className="mt-12">
          <RichTextEditor
            value={lesson.content}
            onChange={(doc) => save({ content: doc })}
            placeholder="Write the lesson: explanations, steps, images, tables…"
            minHeight={360}
            ariaLabel={`Content for ${lesson.title}`}
          />
        </div>
      </div>
      {update.error && <p className="mt-10 text-caption text-flame">Couldn’t save: {update.error.message}</p>}
    </section>
  )
}
