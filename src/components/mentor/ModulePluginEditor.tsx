import { ExternalLink, Pencil, Trash2 } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { useChangeModulePlugin, useModulePlugins } from '../../data/modulePlugins'
import type { ModuleLesson, ModulePlugin } from '../../lib/database.types'
import { ErrorState, LoadingState, SectionLabel } from '../ui'

const completion = 'module-completion'
const maxGuideLength = 4000

export function ModulePluginEditor({ moduleId, lessons, lessonsPending }: {
  moduleId: string
  lessons: ModuleLesson[]
  lessonsPending: boolean
}) {
  const plugins = useModulePlugins(moduleId)
  const change = useChangeModulePlugin(moduleId)
  const [adding, setAdding] = useState(false)
  const [editing, setEditing] = useState<ModulePlugin | null>(null)
  const [pluginKey, setPluginKey] = useState<ModulePlugin['plugin_key']>('scribby-do')
  const [placement, setPlacement] = useState('')
  const [guide, setGuide] = useState('')
  const options = [
    { id: completion, label: 'After module completion' },
    ...lessons.map((lesson, index) => ({ id: lesson.id, label: `Lesson ${index + 1} · ${lesson.title}` })),
  ]
  const labelFor = (lessonId: string | null) => options.find((item) => item.id === (lessonId ?? completion))?.label ?? 'Lesson'
  const available = options.filter((option) =>
    !plugins.data?.some((plugin) => plugin.plugin_key === pluginKey && (plugin.lesson_id ?? completion) === option.id))

  function close() {
    setAdding(false)
    setEditing(null)
    change.reset()
  }

  function submit(event: FormEvent) {
    event.preventDefault()
    if (change.isPending) return
    if (editing) {
      change.mutate({ type: 'edit', id: editing.id, guide: guide.trim() }, { onSuccess: close })
    } else if (available.some((option) => option.id === placement)) {
      change.mutate({
        type: 'add',
        plugin: { lesson_id: placement === completion ? null : placement, plugin_key: pluginKey, guide: guide.trim() },
      }, { onSuccess: close })
    }
  }

  return (
    <section className="mt-36">
      <SectionLabel>Plugins</SectionLabel>
      <div className="mt-12 ml-28 space-y-12">
        {!plugins.data ? (plugins.error
          ? <ErrorState error={plugins.error} onRetry={() => plugins.refetch()} />
          : <LoadingState />) : (
          <>
            {plugins.data.length > 0 && <ul className="space-y-10">
              {options.flatMap((option) => plugins.data!.filter((plugin) => (plugin.lesson_id ?? completion) === option.id)).map((plugin) => {
                const hasGuide = Boolean(plugin.guide.trim())
                return (
                  <li key={plugin.id} className="flex flex-wrap items-center justify-between gap-12 rounded-card border border-chip bg-white px-18 py-12 shadow-card/40">
                    <div className="flex min-w-0 flex-1 items-center gap-12">
                      <div className="flex size-40 shrink-0 items-center justify-center rounded-control bg-gold/15 p-6 ring-1 ring-orange/20">
                        <img
                          src="/scribbydo/breadboard_active-orange.png"
                          alt=""
                          aria-hidden="true"
                          className="size-full object-contain"
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-8">
                          <span className="text-body font-bold text-ink">Scribby Do</span>
                          <span className={`inline-flex h-20 items-center rounded-full px-8 text-tiny leading-none font-bold ${
                            hasGuide ? 'bg-orange/15 text-flame' : 'bg-chip/70 text-subtle'
                          }`}>
                            {hasGuide ? 'Guide added' : 'No guide'}
                          </span>
                        </div>
                        <p className="mt-2 truncate text-caption text-subtle">{labelFor(plugin.lesson_id)}</p>
                      </div>
                    </div>

                    <div className="flex shrink-0 flex-wrap items-center gap-8">
                      <Link
                        className="inline-flex h-34 items-center gap-6 rounded-full border border-orange/40 bg-gold/10 px-14 text-caption font-bold text-flame transition-colors hover:border-orange hover:bg-orange hover:text-paper focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange"
                        to={`/library/${moduleId}/scribby-do/${plugin.id}`}
                      >
                        <ExternalLink className="size-14" aria-hidden="true" />
                        <span>Preview</span>
                      </Link>
                      <button
                        type="button"
                        disabled={change.isPending}
                        className="inline-flex h-34 items-center gap-6 rounded-full border border-chip bg-paper px-14 text-caption font-bold text-ink transition-colors hover:border-muted hover:bg-chip/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange disabled:opacity-50"
                        onClick={() => {
                          change.reset()
                          setAdding(false)
                          setEditing(plugin)
                          setGuide(plugin.guide)
                        }}
                      >
                        <Pencil className="size-14" aria-hidden="true" />
                        <span>Edit guide</span>
                      </button>
                      <span className="mx-4 hidden h-22 w-px bg-chip sm:block" aria-hidden="true" />
                      <button
                        type="button"
                        disabled={change.isPending}
                        className="inline-flex h-34 items-center gap-6 rounded-full border border-transparent px-12 text-caption text-subtle transition-colors hover:border-pink/30 hover:bg-pink/10 hover:text-pink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pink disabled:opacity-50"
                        onClick={() => {
                          if (window.confirm(`Remove Scribby Do from ${labelFor(plugin.lesson_id)}?`)) {
                            change.mutate({ type: 'remove', id: plugin.id }, { onSuccess: () => {
                              if (editing?.id === plugin.id) close()
                            } })
                          }
                        }}
                      >
                        <Trash2 className="size-14" aria-hidden="true" />
                        <span>Remove</span>
                      </button>
                    </div>
                  </li>
                )
              })}
            </ul>}

            {(adding || editing) ? (
              <form className="grid gap-12 rounded-card border border-muted bg-white p-16 text-body" onSubmit={submit}>
                {adding && <div className="grid grid-cols-2 gap-12">
                  <label className="flex flex-col gap-6">
                    Plugin
                    <select className="rounded-control border border-muted px-12 py-8" value={pluginKey}
                      onChange={(event) => setPluginKey(event.target.value as ModulePlugin['plugin_key'])}>
                      <option value="scribby-do">Scribby Do</option>
                    </select>
                  </label>
                  <label className="flex flex-col gap-6">
                    Student access
                    <select required className="rounded-control border border-muted px-12 py-8"
                      value={placement} onChange={(event) => setPlacement(event.target.value)}>
                      <option value="">Choose a lesson or module completion</option>
                      {available.map((option) => <option key={option.id} value={option.id}>{option.label}</option>)}
                    </select>
                  </label>
                </div>}
                <label className="flex flex-col gap-6">
                  {editing ? `Guide for ${labelFor(editing.lesson_id)}` : 'Student guide'}
                  <textarea rows={5} maxLength={maxGuideLength} value={guide} onChange={(event) => setGuide(event.target.value)}
                    placeholder="Describe the circuit to build and what students should observe."
                    className="resize-y rounded-control border border-muted px-12 py-8" />
                </label>
                <div className="flex items-center gap-12">
                  <button type="submit" disabled={change.isPending || (adding && !placement)}
                    className="rounded-full bg-orange px-18 py-8 text-paper transition-colors hover:bg-flame focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange disabled:opacity-50">
                    {change.isPending ? 'Saving…' : editing ? 'Save guide' : 'Add activity'}
                  </button>
                  <button type="button" disabled={change.isPending} onClick={close}
                    className="rounded-full px-14 py-8 text-subtle transition-colors hover:bg-chip/60 hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange disabled:opacity-50">
                    Cancel
                  </button>
                </div>
              </form>
            ) : (
              <button type="button" disabled={lessonsPending || !available.length || change.isPending}
                className="rounded-full border border-orange px-18 py-8 text-body font-bold text-flame transition-colors hover:bg-orange/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange disabled:opacity-50"
                onClick={() => { change.reset(); setAdding(true); setPlacement(''); setGuide('') }}>
                Add plugin
              </button>
            )}
            {change.error && <p role="alert" className="text-caption text-flame">{change.error.message}</p>}
          </>
        )}
      </div>
    </section>
  )
}
