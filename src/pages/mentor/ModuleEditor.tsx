import { CheckCircle2, CloudUpload, Trash2 } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import backIcon from '../../assets/figma/lg-back.svg'
import { ChipSelect, type ChipOption } from '../../components/mentor/ChipSelect'
import { LessonMap } from '../../components/mentor/LessonMap'
import { LessonPanel } from '../../components/mentor/LessonPanel'
import { ModulePluginEditor } from '../../components/mentor/ModulePluginEditor'
import { ProgressionEditor } from '../../components/mentor/ProgressionEditor'
import { RichTextEditor } from '../../components/RichTextEditor'
import { ErrorState, IconButton, LoadingState, SectionLabel } from '../../components/ui'
import {
  useAssignableModules,
  useCreateLesson,
  useDeleteModule,
  useLessons,
  useLibrary,
  useModule,
  useModuleRelations,
  usePrerequisites,
  useSetModuleRelation,
  useUpdateLesson,
  useUpdateModule,
  type ModulePatch,
} from '../../data/mentor'
import { useBadges } from '../../data/queries'
import { badgeArt } from '../../lib/badges'
import type { Module, ModuleLevel, ModuleRelationKind } from '../../lib/database.types'
import { useDebouncedPatch } from '../../lib/useDebouncedPatch'
import { useAuth } from '../../auth/context'
import { StatusChip } from '../../components/mentor/StatusChip'

const LEVELS: ModuleLevel[] = ['Beginner', 'Intermediate', 'Advanced']

/** Starting suggestions; topics used on other modules are offered too, and mentors can type their own. */
const DEFAULT_TOPICS = [
  'Inputs, Output, and Signals',
  'Feedback and Error',
  'Sensors',
  'Motors and Actuation',
  'Circuits and Power',
  'Microcontrollers',
  'Programming Logic',
  'Control Loops',
  'Mechanical Design',
  'Competition Strategy',
]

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
    skills: module.skills,
  })
  const [topics, setTopics] = useState<string[]>(module.topics ?? [])
  const library = useLibrary()
  const catalog = useAssignableModules()
  const topicOptions = useMemo<ChipOption[]>(() => {
    const all = new Set(DEFAULT_TOPICS)
    for (const m of [...(library.data ?? []), ...(catalog.data ?? [])]) for (const t of m.topics ?? []) all.add(t)
    return [...all].sort((a, b) => a.localeCompare(b)).map((t) => ({ value: t, label: t }))
  }, [library.data, catalog.data])
  const changeTopics = (next: string[]) => {
    setTopics(next)
    update.mutate({ topics: next, topic: next.join(' · ') })
  }
  const badgeImage = module.badge_id ? badgeArt(module.badge_id) : null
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
    <div className="relative">
      <IconButton
        icon={backIcon}
        label="Back to library"
        onClick={() => {
          flush()
          navigate('/library')
        }}
        className="absolute top-[57px] -left-[30px] rotate-90"
      />

      {/* Header */}
      <header className="flex min-h-175 items-start gap-24 pt-58 pl-10">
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
      <div className="pb-60">
        <section>
          <SectionLabel>Details</SectionLabel>
          <div className="mt-16 ml-28 grid grid-cols-2 gap-20">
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
              <span className="text-caption text-subtle">Badge earned</span>
              <span className="flex items-center gap-12">
                {badgeImage ? (
                  <img src={badgeImage} alt="" className="size-49 shrink-0 object-contain" />
                ) : (
                  <span className="size-49 shrink-0 rounded-control border border-dashed border-muted" aria-hidden />
                )}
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
              </span>
            </label>
            <div className="col-span-2 flex flex-col gap-8">
              <span className="text-caption text-subtle">Topics</span>
              <ChipSelect
                label="Topics"
                options={topicOptions}
                selected={topics}
                onChange={changeTopics}
                allowCustom
                placeholder="Pick one or more topics, or type a new one"
              />
            </div>
            <label className="col-span-2 flex flex-col gap-8">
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

        <ModuleLinks module={module} />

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

        {/* Module-wide: one ladder for the whole module (not per lesson) */}
        <ProgressionEditor moduleId={module.id} />
        <ModulePluginEditor moduleId={module.id} lessons={list} lessonsPending={lessons.isPending} />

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

/** Solid / broken line swatch matching the constellation lines in Your Space. */
function LineSwatch({ kind }: { kind: ModuleRelationKind }) {
  return (
    <svg width="22" height="6" viewBox="0 0 22 6" aria-hidden className="shrink-0">
      <line
        x1="1"
        y1="3"
        x2="21"
        y2="3"
        stroke="#272727"
        strokeOpacity={0.6}
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeDasharray={kind === 'related' ? '4 4' : undefined}
      />
    </svg>
  )
}

/** Prerequisite modules (solid line in Your Space) and related modules (broken line). */
function ModuleLinks({ module }: { module: Module }) {
  const library = useLibrary()
  const catalog = useAssignableModules()
  const relations = useModuleRelations()
  const setRelation = useSetModuleRelation(module.id)

  const others = useMemo(() => {
    const byId = new Map<string, Module>()
    for (const m of [...(catalog.data ?? []), ...(library.data ?? [])]) if (m.id !== module.id) byId.set(m.id, m)
    return byId
  }, [catalog.data, library.data, module.id])

  const rel = relations.data ?? []
  const prereqIds = rel.filter((r) => r.module_id === module.id && r.kind === 'prerequisite').map((r) => r.other_id)
  const relatedIds = rel
    .filter((r) => r.kind === 'related' && (r.module_id === module.id || r.other_id === module.id))
    .map((r) => (r.module_id === module.id ? r.other_id : r.module_id))
  const requiredBy = rel.filter((r) => r.other_id === module.id && r.kind === 'prerequisite').map((r) => r.module_id)

  const options = (exclude: string[]): ChipOption[] =>
    [...others.values()]
      .filter((m) => !exclude.includes(m.id))
      .sort((a, b) => a.title.localeCompare(b.title))
      .map((m) => ({ value: m.id, label: m.title, hint: m.status === 'draft' ? 'Draft' : m.level }))

  const diff = (prev: string[], next: string[], kind: ModuleRelationKind) => {
    for (const id of next) if (!prev.includes(id)) setRelation.mutate({ otherId: id, kind })
    for (const id of prev) if (!next.includes(id)) setRelation.mutate({ otherId: id, kind: null })
  }
  const error = setRelation.error ?? relations.error

  return (
    <section className="mt-36">
      <SectionLabel>Connected modules</SectionLabel>
      <p className="mt-6 ml-28 text-caption text-subtle">
        These links draw the lines between stars in each student’s Your Space: solid for a prerequisite, broken for related. A module with no links shines on its own.
      </p>
      <div className="mt-16 ml-28 grid grid-cols-2 gap-20">
        <div className="flex flex-col gap-8">
          <span className="flex items-center gap-8 text-caption text-subtle">
            <LineSwatch kind="prerequisite" /> Prerequisite modules
          </span>
          <ChipSelect
            label="Prerequisite modules"
            options={options([...relatedIds, ...requiredBy])}
            selected={prereqIds}
            onChange={(next) => diff(prereqIds, next, 'prerequisite')}
            disabled={relations.isPending}
            placeholder="Modules to finish first"
          />
          {requiredBy.length > 0 && (
            <p className="text-caption text-muted">
              Required by: {requiredBy.map((id) => others.get(id)?.title ?? 'another module').join(', ')}
            </p>
          )}
        </div>
        <div className="flex flex-col gap-8">
          <span className="flex items-center gap-8 text-caption text-subtle">
            <LineSwatch kind="related" /> Related modules
          </span>
          <ChipSelect
            label="Related modules"
            options={options([...prereqIds, ...requiredBy])}
            selected={relatedIds}
            onChange={(next) => diff(relatedIds, next, 'related')}
            disabled={relations.isPending}
            placeholder="Modules that cover related ideas"
          />
        </div>
      </div>
      {error && <p className="mt-8 ml-28 text-caption text-flame">{error.message}</p>}
    </section>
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
