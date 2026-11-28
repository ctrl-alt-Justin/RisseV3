import { ArrowDown, ArrowUp, ExternalLink, Pencil, Plus, Trash2 } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { useChangeModulePlugin, useModulePlugins } from '../../data/modulePlugins'
import type { ModuleLesson, ModulePlugin } from '../../lib/database.types'
import {
  MAX_GUIDE_LENGTH,
  STEP_CHECK_OPTIONS,
  parseMentorGuide,
  serializeMentorGuide,
  suggestStepCheck,
  type StepCheckType,
} from '../../plugins/scribby-do/engine/breadboard/guideSchema'
import { ErrorState, LoadingState, SectionLabel } from '../ui'

const completion = 'module-completion'

interface EditableStep {
  id: string
  instruction: string
  check: StepCheckType
  checkTouched: boolean
}

function makeStepId(): string {
  return `step-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`
}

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
  const [goal, setGoal] = useState('')
  const [steps, setSteps] = useState<EditableStep[]>([])

  const options = [
    { id: completion, label: 'After module completion' },
    ...lessons.map((lesson, index) => ({ id: lesson.id, label: `Lesson ${index + 1} · ${lesson.title}` })),
  ]
  const labelFor = (lessonId: string | null) => options.find((item) => item.id === (lessonId ?? completion))?.label ?? 'Lesson'
  const available = options.filter((option) =>
    !plugins.data?.some((plugin) => plugin.plugin_key === pluginKey && (plugin.lesson_id ?? completion) === option.id))

  const serializedGuide = serializeMentorGuide({
    version: 1,
    goal,
    steps: steps.map(({ id, instruction, check }) => ({ id, instruction, check })),
  })
  const hasBlankStep = steps.some((step) => !step.instruction.trim())
  const exceedsLimit = serializedGuide.length > MAX_GUIDE_LENGTH
  const goalMissing = !goal.trim()

  function close() {
    setAdding(false)
    setEditing(null)
    change.reset()
  }

  function loadGuideIntoForm(rawGuide: string) {
    const parsed = parseMentorGuide(rawGuide)
    if (!parsed) {
      setGoal('')
      setSteps([])
      return
    }
    setGoal(parsed.goal)
    setSteps(
      parsed.steps.map((step) => ({
        ...step,
        checkTouched: true,
      })),
    )
  }

  function addStep() {
    setSteps((prev) => [
      ...prev,
      { id: makeStepId(), instruction: '', check: 'manual', checkTouched: false },
    ])
  }

  function moveStep(index: number, delta: -1 | 1) {
    const target = index + delta
    if (target < 0 || target >= steps.length) return
    setSteps((prev) => {
      const next = [...prev]
      const [moved] = next.splice(index, 1)
      next.splice(target, 0, moved)
      return next
    })
  }

  function submit(event: FormEvent) {
    event.preventDefault()
    if (change.isPending || goalMissing || hasBlankStep || exceedsLimit) return
    if (editing) {
      change.mutate({ type: 'edit', id: editing.id, guide: serializedGuide }, { onSuccess: close })
    } else if (available.some((option) => option.id === placement)) {
      change.mutate({
        type: 'add',
        plugin: {
          lesson_id: placement === completion ? null : placement,
          plugin_key: pluginKey,
          guide: serializedGuide,
        },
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
                const parsed = parseMentorGuide(plugin.guide)
                const hasGuide = Boolean(parsed?.goal || parsed?.steps.length)
                const badgeText = !hasGuide
                  ? 'No guide'
                  : parsed!.steps.length > 0
                    ? `Goal + ${parsed!.steps.length} ${parsed!.steps.length === 1 ? 'step' : 'steps'}`
                    : 'Goal set'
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
                            {badgeText}
                          </span>
                        </div>
                        <p className="mt-2 truncate text-caption text-subtle">{labelFor(plugin.lesson_id)}</p>
                        {parsed?.goal && (
                          <p className="mt-2 truncate text-tiny text-ink/80">Goal: {parsed.goal}</p>
                        )}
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
                          loadGuideIntoForm(plugin.guide)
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
              <form className="grid gap-16 rounded-card border border-muted bg-white p-20 text-body" onSubmit={submit}>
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
                  <span className="font-bold text-ink">
                    {editing ? `End Goal for ${labelFor(editing.lesson_id)}` : 'End Goal'}{' '}
                    <span className="font-normal text-flame">*</span>
                  </span>
                  <input
                    required
                    value={goal}
                    onChange={(event) => setGoal(event.target.value)}
                    placeholder="e.g., Light up an LED safely"
                    className="h-42 rounded-control border border-muted px-12 text-body text-ink outline-none focus:border-orange"
                  />
                </label>

                <div className="flex flex-col gap-10 rounded-control border border-chip bg-paper p-14">
                  <div className="flex flex-wrap items-center justify-between gap-8">
                    <div>
                      <p className="text-caption font-bold text-ink">Step-by-step guide (optional)</p>
                      <p className="text-tiny text-subtle">
                        Steps unlock progressively one by one as students complete each check on the breadboard.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={addStep}
                      className="inline-flex items-center gap-6 rounded-full border border-orange/50 bg-white px-12 py-5 text-caption font-bold text-flame transition-colors hover:bg-gold/15"
                    >
                      <Plus className="size-14" /> Add step
                    </button>
                  </div>

                  {steps.length === 0 ? (
                    <p className="text-caption text-muted">
                      No custom steps added yet — Scribby Do will show the End Goal and live electrical coaching.
                    </p>
                  ) : (
                    <ol className="flex flex-col gap-10">
                      {steps.map((step, index) => (
                        <li
                          key={step.id}
                          className="grid grid-cols-1 items-center gap-10 rounded-control border border-chip bg-white p-12 md:grid-cols-[auto_minmax(0,1fr)_22rem_auto]"
                        >
                          <span className="flex size-28 shrink-0 items-center justify-center rounded-full bg-orange/15 text-tiny font-bold text-flame">
                            {index + 1}
                          </span>
                          <input
                            value={step.instruction}
                            aria-label={`Step ${index + 1} instruction`}
                            placeholder={`Step ${index + 1} instruction (e.g., Place breadboard, Connect battery…)`}
                            onChange={(event) => {
                              const nextInstruction = event.target.value
                              setSteps((prev) =>
                                prev.map((s) =>
                                  s.id === step.id
                                    ? {
                                        ...s,
                                        instruction: nextInstruction,
                                        check: s.checkTouched
                                          ? s.check
                                          : suggestStepCheck(nextInstruction),
                                      }
                                    : s,
                                ),
                              )
                            }}
                            className="h-36 min-w-0 rounded-control border border-chip bg-paper px-10 text-caption text-ink outline-none focus:border-orange"
                          />
                          <select
                            value={step.check}
                            aria-label={`Step ${index + 1} completion check`}
                            onChange={(event) => {
                              const nextCheck = event.target.value as StepCheckType
                              setSteps((prev) =>
                                prev.map((s) =>
                                  s.id === step.id
                                    ? { ...s, check: nextCheck, checkTouched: true }
                                    : s,
                                ),
                              )
                            }}
                            className="h-36 rounded-control border border-chip bg-paper px-10 text-caption text-ink outline-none focus:border-orange"
                          >
                            {STEP_CHECK_OPTIONS.map((opt) => (
                              <option key={opt.value} value={opt.value}>
                                {opt.label}
                              </option>
                            ))}
                          </select>
                          <div className="flex items-center gap-4">
                            <button
                              type="button"
                              aria-label={`Move step ${index + 1} up`}
                              disabled={index === 0}
                              onClick={() => moveStep(index, -1)}
                              className="flex size-30 items-center justify-center rounded-full text-subtle hover:bg-chip/60 hover:text-ink disabled:opacity-30"
                            >
                              <ArrowUp className="size-15" />
                            </button>
                            <button
                              type="button"
                              aria-label={`Move step ${index + 1} down`}
                              disabled={index === steps.length - 1}
                              onClick={() => moveStep(index, 1)}
                              className="flex size-30 items-center justify-center rounded-full text-subtle hover:bg-chip/60 hover:text-ink disabled:opacity-30"
                            >
                              <ArrowDown className="size-15" />
                            </button>
                            <button
                              type="button"
                              aria-label={`Delete step ${index + 1}`}
                              onClick={() =>
                                setSteps((prev) => prev.filter((s) => s.id !== step.id))
                              }
                              className="flex size-30 items-center justify-center rounded-full text-muted hover:bg-pink/10 hover:text-pink"
                            >
                              <Trash2 className="size-15" />
                            </button>
                          </div>
                        </li>
                      ))}
                    </ol>
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-10 text-tiny">
                  <div>
                    {hasBlankStep ? (
                      <span className="text-flame">Fill in or remove blank step instructions before saving.</span>
                    ) : exceedsLimit ? (
                      <span className="text-flame">
                        Guide exceeds {MAX_GUIDE_LENGTH} characters ({serializedGuide.length}). Trim instructions slightly.
                      </span>
                    ) : null}
                  </div>
                  <span className={exceedsLimit ? 'font-bold text-flame' : 'text-subtle'}>
                    {serializedGuide.length} / {MAX_GUIDE_LENGTH} chars
                  </span>
                </div>

                <div className="flex items-center gap-12">
                  <button
                    type="submit"
                    disabled={
                      change.isPending ||
                      goalMissing ||
                      hasBlankStep ||
                      exceedsLimit ||
                      (adding && !placement)
                    }
                    className="rounded-full bg-orange px-18 py-8 text-paper transition-colors hover:bg-flame focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange disabled:opacity-50"
                  >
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
                onClick={() => { change.reset(); setAdding(true); setPlacement(''); setGoal(''); setSteps([]) }}>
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
