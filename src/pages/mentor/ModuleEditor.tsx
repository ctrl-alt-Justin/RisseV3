import { CheckCircle2, CloudUpload, Trash2 } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import backIcon from '../../assets/figma/lg-back.svg'
import { LessonMap } from '../../components/mentor/LessonMap'
import { LessonPanel } from '../../components/mentor/LessonPanel'
import { RichTextEditor } from '../../components/RichTextEditor'
import { ErrorState, IconButton, LoadingState, SectionLabel } from '../../components/ui'
import {
  useCreateLesson,
  useDeleteModule,
  useLessons,
  useModule,
  usePrerequisites,
  useUpdateLesson,
  useUpdateModule,
  type ModulePatch,
} from '../../data/mentor'
import { useBadges } from '../../data/queries'
import type { Module, ModuleLevel } from '../../lib/database.types'
import { useDebouncedPatch } from '../../lib/useDebouncedPatch'
import { useAuth } from '../../auth/context'
import { StatusChip } from '../../components/mentor/StatusChip'

const LEVELS: ModuleLevel[] = ['Beginner', 'Intermediate', 'Advanced']

const fieldClass =
  'h-49 w-full rounded-control border border-muted bg-white px-16 text-body text-ink outline-none transition-colors placeholder:text-muted focus:border-orange focus:ring-2 focus:ring-orange/20'

/** Where to drop the next new lesson on the map: a gentle zig-zag path. */
function nextPosition(i: number) {
  const col = i % 5
  const row = Math.floor(i / 5)
  return { x: 0.1 + col * 0.2, y: Math.min(0.85, 0.22 + row * 0.32 + (col % 2 ? 0.14 : 0)) }
}

function Editor({ module }: { module: Module }) {
  const navigate = useNavigate()
  const update = useUpdateModule(module.id)
  const del = useDeleteModule()
  const badges = useBadges()
  const lessons = useLessons(module.id)
  const lessonIds = lessons.data?.map((l) => l.id)
  const prereqs = usePrerequisites(module.id, lessonIds)
  const createLesson = useCreateLesson(module.id)
  const moveLesson = useUpdateLesson(module.id)
  const panelRef = useRef<HTMLDivElement>(null)

  const [draft, setDraft] = useState({
    title: module.title,
    topic: module.topic,
    skills: module.skills,
  })
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const { queue: save, flush } = useDebouncedPatch<ModulePatch>((patch) => update.mutate(patch))

  const set = (field: keyof typeof draft, value: string) => {
    setDraft((d) => ({ ...d, [field]: value }))
    if (field !== 'title' || value.trim()) save({ [field]: field === 'title' ? value.trim() : value })
  }

  const list = lessons.data ?? []
  const selectedIndex = list.findIndex((l) => l.id === selectedId)
  const selected = selectedIndex >= 0 ? list[selectedIndex] : null

  useEffect(() => {
    if (selectedId) panelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }, [selectedId])

  const addLesson = () =>
    createLesson.mutate(
      { ...nextPosition(list.length), position: list.length },
      { onSuccess: (l) => setSelectedId(l.id) },
    )

  const published = module.status === 'published'
  const saving = update.isPending || moveLesson.isPending

  return (
    <div className="relative flex h-full flex-col">
      <IconButton
        icon={backIcon}
        label="Back to library"
        onClick={() => {
          flush()
          navigate('/library')
        }}
        className="absolute top-24 -left-22 rotate-90"
      />

      {/* Header */}
      <header className="flex h-175 shrink-0 items-start gap-24 pt-55 pl-10">
        <div className="min-w-0 flex-1">
          <label htmlFor="module-title" className="sr-only">
            Module title
          </label>
          <input
            id="module-title"
            value={draft.title}
            onChange={(e) => set('title', e.target.value)}
            placeholder="Module title"
            className="w-full truncate border-b-2 border-transparent bg-transparent font-display text-display leading-[1.2] text-ink outline-none hover:border-chip focus:border-orange"
          />
          <div className="mt-6 flex items-center gap-14">
            <StatusChip status={module.status} />
            <span role="status" className="flex items-center gap-6 text-caption text-subtle">
              {update.error ? (
                <span className="text-flame">Couldn’t save: {update.error.message}</span>
              ) : saving ? (
                <>
                  <CloudUpload className="size-16" /> Saving…
                </>
              ) : (
                <>
                  <CheckCircle2 className="size-16" /> All changes saved
                </>
              )}
            </span>
          </div>
        </div>
        <div className="mt-8 mr-8 flex items-center gap-12">
          <button
            type="button"
            disabled={del.isPending}
            onClick={() => {
              if (window.confirm(`Delete “${module.title}” and all its lessons? This can’t be undone.`))
                del.mutate(module.id, { onSuccess: () => navigate('/library') })
            }}
            className="flex items-center gap-8 rounded-full px-16 py-8 text-body text-subtle hover:bg-chip/60 hover:text-flame"
          >
            <Trash2 className="size-18" /> Delete
          </button>
          <button
            type="button"
            disabled={update.isPending || (!published && list.length === 0)}
            title={!published && list.length === 0 ? 'Add at least one lesson before publishing' : undefined}
            onClick={() => {
              flush()
              update.mutate({ status: published ? 'draft' : 'published' })
            }}
            className={`h-49 rounded-full px-24 text-body transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
              published ? 'border border-muted text-ink hover:bg-chip/60' : 'bg-orange text-paper shadow-glow hover:bg-flame'
            }`}
          >
            {published ? 'Unpublish' : 'Publish'}
          </button>
        </div>
      </header>

      {/* Body */}
      <div className="-mr-30 min-h-0 flex-1 overflow-y-auto pr-30 pb-60">
        <section>
          <SectionLabel>Details</SectionLabel>
          <div className="mt-16 ml-28 grid grid-cols-3 gap-20">
            <label className="flex flex-col gap-8">
              <span className="text-caption text-subtle">Level</span>
              <select
                value={module.level}
                onChange={(e) => update.mutate({ level: e.target.value as ModuleLevel })}
                className={fieldClass}
              >
                {LEVELS.map((l) => (
                  <option key={l}>{l}</option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-8">
              <span className="text-caption text-subtle">Topic</span>
              <input
                value={draft.topic}
                onChange={(e) => set('topic', e.target.value)}
                placeholder="e.g. Inputs, Output, and Signals"
                className={fieldClass}
              />
            </label>
            <label className="flex flex-col gap-8">
              <span className="text-caption text-subtle">Badge earned</span>
              <select
                value={module.badge_id ?? ''}
                onChange={(e) => update.mutate({ badge_id: e.target.value || null })}
                className={fieldClass}
              >
                <option value="">No badge</option>
                {(badges.data ?? []).map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="col-span-3 flex flex-col gap-8">
              <span className="text-caption text-subtle">Skills acquired</span>
              <input
                value={draft.skills}
                onChange={(e) => set('skills', e.target.value)}
                placeholder="e.g. Circuit fundamentals, motor control, power management"
                className={fieldClass}
              />
            </label>
          </div>
        </section>

        <section className="mt-36">
          <SectionLabel>Description</SectionLabel>
          <div className="mt-12 ml-28">
            <RichTextEditor
              value={module.description}
              onChange={(doc) => save({ description: doc })}
              placeholder="What will students build and learn in this module?"
              minHeight={160}
              ariaLabel="Module description"
            />
          </div>
        </section>

        <section className="mt-36">
          <SectionLabel count={list.length}>Lessons</SectionLabel>
          <p className="mt-6 ml-28 text-caption text-subtle">
            Each orb is a lesson milestone. Select one to write it and choose its prerequisites.
          </p>
          <div className="mt-14 ml-28">
            {lessons.isPending ? (
              <LoadingState />
            ) : lessons.error ? (
              <ErrorState error={lessons.error} onRetry={() => lessons.refetch()} />
            ) : (
              <LessonMap
                lessons={list}
                prerequisites={prereqs.data ?? []}
                selectedId={selectedId}
                onSelect={(id) => setSelectedId((cur) => (cur === id ? null : id))}
                onMove={(id, x, y) => moveLesson.mutate({ id, x, y })}
                onAdd={addLesson}
                adding={createLesson.isPending}
              />
            )}
            {createLesson.error && <p className="mt-8 text-caption text-flame">{createLesson.error.message}</p>}
          </div>
        </section>

        <div ref={panelRef} className="mt-28 ml-28 scroll-mt-20">
          {selected ? (
            <LessonPanel
              key={selected.id}
              moduleId={module.id}
              lesson={selected}
              index={selectedIndex}
              lessons={list}
              prerequisites={prereqs.data ?? []}
              onDeleted={() => setSelectedId(null)}
            />
          ) : list.length > 0 ? (
            <p className="text-body text-muted">Select a lesson on the map to edit it.</p>
          ) : null}
        </div>
      </div>
    </div>
  )
}

export function ModuleEditor() {
  const { moduleId = '' } = useParams()
  const module = useModule(moduleId)
  const { user } = useAuth()

  if (module.isPending) return <div className="pt-150"><LoadingState /></div>
  if (module.error) return <div className="pt-150"><ErrorState error={module.error} onRetry={() => module.refetch()} /></div>
  if (!module.data || module.data.created_by !== user?.id)
    return <div className="pt-150"><ErrorState error={new Error('Module not found, or it isn’t one of yours.')} /></div>
  return <Editor key={module.data.id} module={module.data} />
}
