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
            {plugins.data.length > 0 && <ul className="space-y-8">
              {options.flatMap((option) => plugins.data!.filter((plugin) => (plugin.lesson_id ?? completion) === option.id)).map((plugin) => (
                <li key={plugin.id} className="flex flex-wrap items-center gap-12 rounded-control border border-chip bg-white px-16 py-10 text-body">
                  <span className="font-bold">Scribby Do</span>
                  <span className="min-w-0 flex-1 text-caption text-subtle">{labelFor(plugin.lesson_id)}</span>
                  <Link className="text-caption text-flame underline" to={`/library/${moduleId}/scribby-do/${plugin.id}`}>Preview</Link>
                  <button type="button" disabled={change.isPending} className="text-caption text-flame underline" onClick={() => {
                    change.reset()
                    setAdding(false)
                    setEditing(plugin)
                    setGuide(plugin.guide)
                  }}>Edit guide</button>
                  <button type="button" disabled={change.isPending} className="text-caption text-subtle underline" onClick={() => {
                    if (window.confirm(`Remove Scribby Do from ${labelFor(plugin.lesson_id)}?`)) {
                      change.mutate({ type: 'remove', id: plugin.id }, { onSuccess: () => {
                        if (editing?.id === plugin.id) close()
                      } })
                    }
                  }}>Remove</button>
                </li>
              ))}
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
                <div className="flex gap-12">
                  <button type="submit" disabled={change.isPending || (adding && !placement)}
                    className="rounded-full bg-orange px-16 py-8 text-paper disabled:opacity-50">
                    {change.isPending ? 'Saving…' : editing ? 'Save guide' : 'Add activity'}
                  </button>
                  <button type="button" disabled={change.isPending} onClick={close} className="px-8 text-subtle">Cancel</button>
                </div>
              </form>
            ) : (
              <button type="button" disabled={lessonsPending || !available.length || change.isPending}
                className="rounded-full border border-orange px-16 py-8 text-body text-flame disabled:opacity-50"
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
