import { AlertCircle, ArrowDown, ArrowUp, ChevronDown, GripVertical, Lock, Plus, Trash2, X } from 'lucide-react'
import { useEffect, useId, useState, type ReactNode } from 'react'
import {
  useCreateRecallCard,
  useDeleteRecallCard,
  useRecallCards,
  useReorderRecallCards,
  useUpdateRecallCard,
} from '../../data/mentor'
import type { RecallCard } from '../../lib/database.types'
import {
  defaultData,
  missing,
  parseBlanks,
  QUESTION_TYPES,
  STAGES,
  typesForStage,
  type QuestionData,
  type Stage,
} from '../../lib/questions'
import { useDebouncedPatch } from '../../lib/useDebouncedPatch'
import { ChipSelect } from './ChipSelect'

/*
 * Mentor editor for the progression ladder behind a module's star:
 * Recall (multiple choice · identification · fill in the blanks) →
 * Application (rank 1–5 · two-tier multiple choice · who's right) →
 * Retention → Mastery (coming later). Every change autosaves.
 */

const input =
  'h-40 w-full min-w-0 rounded-control border border-chip bg-white px-14 text-body text-ink outline-none placeholder:text-muted focus:border-orange focus:ring-2 focus:ring-orange/20'

function SmallBtn({ label, onClick, disabled, children }: { label: string; onClick: () => void; disabled?: boolean; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={onClick}
      className="flex size-32 shrink-0 items-center justify-center rounded-full text-subtle hover:bg-chip/60 hover:text-ink disabled:opacity-30 disabled:hover:bg-transparent"
    >
      {children}
    </button>
  )
}

function AddRow({ label, onClick, disabled }: { label: string; onClick: () => void; disabled?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="flex h-32 w-fit items-center gap-6 rounded-full px-12 text-caption text-orange hover:bg-orange/10 disabled:hidden"
    >
      <Plus className="size-16" /> {label}
    </button>
  )
}

/** Choices with one marked correct (radio). */
function ChoiceList({
  name,
  items,
  correct,
  onChange,
  max = 6,
  placeholder = 'Choice',
}: {
  name: string
  items: string[]
  correct: number
  onChange: (items: string[], correct: number) => void
  max?: number
  placeholder?: string
}) {
  return (
    <div className="flex flex-col gap-8">
      {items.map((item, i) => (
        <div key={i} className="flex items-center gap-10">
          <input
            type="radio"
            name={name}
            checked={correct === i}
            onChange={() => onChange(items, i)}
            aria-label={`Mark ${placeholder.toLowerCase()} ${i + 1} correct`}
            title="Correct answer"
            className="size-18 shrink-0 accent-orange"
          />
          <input
            value={item}
            onChange={(e) => onChange(items.map((x, k) => (k === i ? e.target.value : x)), correct)}
            placeholder={`${placeholder} ${String.fromCharCode(65 + i)}`}
            aria-label={`${placeholder} ${i + 1}`}
            className={`${input} ${correct === i ? 'border-orange/60 bg-orange/5' : ''}`}
          />
          <SmallBtn
            label={`Remove ${placeholder.toLowerCase()} ${i + 1}`}
            disabled={items.length <= 2}
            onClick={() => onChange(items.filter((_, k) => k !== i), correct === i ? 0 : correct > i ? correct - 1 : correct)}
          >
            <X className="size-16" />
          </SmallBtn>
        </div>
      ))}
      <AddRow label={`Add ${placeholder.toLowerCase()}`} disabled={items.length >= max} onClick={() => onChange([...items, ''], correct)} />
      <p className="text-tiny text-muted">Select the circle next to the correct {placeholder.toLowerCase()}. Students see them shuffled.</p>
    </div>
  )
}

function TypeFields({ card, prompt, data, set }: { card: RecallCard; prompt: string; data: QuestionData; set: (d: QuestionData) => void }) {
  switch (card.type) {
    case 'multiple_choice':
      return (
        <ChoiceList
          name={`mc-${card.id}`}
          items={data.options ?? []}
          correct={data.correct ?? 0}
          onChange={(options, correct) => set({ ...data, options, correct })}
        />
      )

    case 'identification':
      return (
        <div className="flex flex-col gap-6">
          <span className="text-caption text-subtle">Accepted answers</span>
          <ChipSelect
            label="Accepted answers"
            options={[]}
            selected={data.answers ?? []}
            onChange={(answers) => set({ ...data, answers })}
            allowCustom
            placeholder="Type an answer and press Enter (add spellings or synonyms too)"
          />
          <p className="text-tiny text-muted">Capital letters, spaces and punctuation don’t matter when checking.</p>
        </div>
      )

    case 'fill_blank': {
      const parts = parseBlanks(prompt)
      return (
        <div className="flex flex-col gap-6">
          <span className="text-caption text-subtle">Student preview</span>
          <p className="rounded-control bg-paper px-16 py-12 text-body leading-[2] text-ink">
            {parts.length ? (
              parts.map((p, i) =>
                'text' in p ? (
                  <span key={i}>{p.text}</span>
                ) : (
                  <span key={i} className="mx-2 inline-block min-w-90 rounded-thumb border-b-2 border-orange bg-orange/10 px-8 text-center text-caption text-flame">
                    {p.accepts.join(' / ') || '?'}
                  </span>
                ),
              )
            ) : (
              <span className="text-muted">Your sentence appears here.</span>
            )}
          </p>
          <p className="text-tiny text-muted">
            Wrap each blank’s answer in {'{{ }}'}. Allow other answers with |, e.g. {'{{motor driver|H-bridge}}'}.
          </p>
        </div>
      )
    }

    case 'rank': {
      const items = data.items ?? []
      const move = (i: number, d: -1 | 1) => {
        const next = [...items]
        ;[next[i], next[i + d]] = [next[i + d], next[i]]
        set({ ...data, items: next })
      }
      return (
        <div className="flex flex-col gap-8">
          <span className="text-caption text-subtle">Items, in the correct order (students get them shuffled)</span>
          {items.map((item, i) => (
            <div key={i} className="flex items-center gap-8">
              <span className="flex size-28 shrink-0 items-center justify-center rounded-full bg-indigo text-caption text-paper">{i + 1}</span>
              <input
                value={item}
                onChange={(e) => set({ ...data, items: items.map((x, k) => (k === i ? e.target.value : x)) })}
                placeholder={`Item ${i + 1}`}
                aria-label={`Rank item ${i + 1}`}
                className={input}
              />
              <SmallBtn label="Move up" disabled={i === 0} onClick={() => move(i, -1)}>
                <ArrowUp className="size-16" />
              </SmallBtn>
              <SmallBtn label="Move down" disabled={i === items.length - 1} onClick={() => move(i, 1)}>
                <ArrowDown className="size-16" />
              </SmallBtn>
              <SmallBtn label={`Remove item ${i + 1}`} disabled={items.length <= 2} onClick={() => set({ ...data, items: items.filter((_, k) => k !== i) })}>
                <X className="size-16" />
              </SmallBtn>
            </div>
          ))}
          <AddRow label="Add item" disabled={items.length >= 5} onClick={() => set({ ...data, items: [...items, ''] })} />
        </div>
      )
    }

    case 'two_tier':
      return (
        <div className="flex flex-col gap-14">
          <div className="flex flex-col gap-8">
            <span className="text-caption font-bold text-subtle">Tier 1 · Answer</span>
            <ChoiceList
              name={`t1-${card.id}`}
              items={data.options ?? []}
              correct={data.correct ?? 0}
              onChange={(options, correct) => set({ ...data, options, correct })}
            />
          </div>
          <div className="flex flex-col gap-8">
            <span className="text-caption font-bold text-subtle">Tier 2 · Reason</span>
            <input
              value={data.reasonPrompt ?? ''}
              onChange={(e) => set({ ...data, reasonPrompt: e.target.value })}
              placeholder="Which reason best explains your answer?"
              aria-label="Reason question"
              className={input}
            />
            <ChoiceList
              name={`t2-${card.id}`}
              items={data.reasons ?? []}
              correct={data.correctReason ?? 0}
              onChange={(reasons, correctReason) => set({ ...data, reasons, correctReason })}
              placeholder="Reason"
            />
          </div>
        </div>
      )

    case 'whos_right': {
      const claims = data.claims ?? []
      const correct = data.correct ?? 0
      const setClaim = (i: number, patch: Partial<{ name: string; claim: string }>) =>
        set({ ...data, claims: claims.map((c, k) => (k === i ? { ...c, ...patch } : c)) })
      return (
        <div className="flex flex-col gap-8">
          <span className="text-caption text-subtle">People and what they claim · select who’s right</span>
          {claims.map((c, i) => (
            <div key={i} className="flex items-center gap-10">
              <input
                type="radio"
                name={`wr-${card.id}`}
                checked={correct === i}
                onChange={() => set({ ...data, correct: i })}
                aria-label={`Mark person ${i + 1} as right`}
                title="This person is right"
                className="size-18 shrink-0 accent-orange"
              />
              <input
                value={c.name}
                onChange={(e) => setClaim(i, { name: e.target.value })}
                placeholder="Name"
                aria-label={`Person ${i + 1} name`}
                className={`${input} w-160! shrink-0`}
              />
              <input
                value={c.claim}
                onChange={(e) => setClaim(i, { claim: e.target.value })}
                placeholder="What they say…"
                aria-label={`Person ${i + 1} claim`}
                className={`${input} ${correct === i ? 'border-orange/60 bg-orange/5' : ''}`}
              />
              <SmallBtn
                label={`Remove person ${i + 1}`}
                disabled={claims.length <= 2}
                onClick={() =>
                  set({ ...data, claims: claims.filter((_, k) => k !== i), correct: correct === i ? 0 : correct > i ? correct - 1 : correct })
                }
              >
                <X className="size-16" />
              </SmallBtn>
            </div>
          ))}
          <AddRow label="Add person" disabled={claims.length >= 4} onClick={() => set({ ...data, claims: [...claims, { name: '', claim: '' }] })} />
        </div>
      )
    }
  }
}

type Arrange = {
  count: number
  onMove: (to: number) => void
  dragging: boolean
  dropHere: boolean
  onDragStart: () => void
  onDragOver: () => void
  onDrop: () => void
  onDragEnd: () => void
}

function QuestionCard({
  card,
  index,
  moduleId,
  arrange,
}: {
  card: RecallCard
  index: number
  moduleId: string
  arrange: Arrange
}) {
  // Only the grip starts a drag, so text inside the card can still be selected.
  const [armed, setArmed] = useState(false)
  const update = useUpdateRecallCard(moduleId)
  const del = useDeleteRecallCard(moduleId)
  const [prompt, setPrompt] = useState(card.prompt)
  const [data, setData] = useState<QuestionData>(card.data ?? {})
  const { queue } = useDebouncedPatch<{ prompt?: string; data?: QuestionData }>((patch) => update.mutate({ id: card.id, ...patch }))
  const meta = QUESTION_TYPES[card.type]
  const problem = missing({ type: card.type, prompt, data })

  return (
    <li
      draggable={armed}
      onDragStart={(e) => {
        e.dataTransfer.effectAllowed = 'move'
        arrange.onDragStart()
      }}
      onDragOver={(e) => {
        e.preventDefault()
        arrange.onDragOver()
      }}
      onDrop={(e) => {
        e.preventDefault()
        arrange.onDrop()
      }}
      onDragEnd={() => {
        setArmed(false)
        arrange.onDragEnd()
      }}
      className={`relative rounded-card border bg-white py-20 pr-24 pl-14 transition-[opacity,border-color,box-shadow] ${
        arrange.dragging ? 'opacity-40' : ''
      } ${arrange.dropHere ? 'border-orange shadow-glow' : 'border-muted'}`}
    >
      <div className="flex items-center gap-12">
        <span
          onPointerDown={() => setArmed(true)}
          onPointerUp={() => setArmed(false)}
          title="Drag to reorder"
          aria-hidden
          className="flex h-32 w-20 cursor-grab items-center justify-center text-muted hover:text-ink active:cursor-grabbing"
        >
          <GripVertical className="size-18" />
        </span>
        <span className="text-body font-bold text-ink">Q{index + 1}</span>
        <span className="rounded-full bg-periwinkle/15 px-12 py-3 text-caption text-indigo">{meta.label}</span>
        <span className="ml-auto" />
        <SmallBtn label={`Move Q${index + 1} up`} disabled={index === 0} onClick={() => arrange.onMove(index - 1)}>
          <ArrowUp className="size-16" />
        </SmallBtn>
        <SmallBtn label={`Move Q${index + 1} down`} disabled={index === arrange.count - 1} onClick={() => arrange.onMove(index + 1)}>
          <ArrowDown className="size-16" />
        </SmallBtn>
        <button
          type="button"
          onClick={() => window.confirm(`Delete Q${index + 1}?`) && del.mutate(card.id)}
          disabled={del.isPending}
          className="flex items-center gap-6 rounded-full px-12 py-6 text-caption text-subtle hover:bg-chip/60 hover:text-flame"
        >
          <Trash2 className="size-16" /> Delete
        </button>
      </div>

      <div className="pl-32">
      <label className="mt-12 flex flex-col gap-6">
        <span className="text-caption text-subtle">{meta.promptLabel}</span>
        <textarea
          rows={2}
          value={prompt}
          onChange={(e) => {
            setPrompt(e.target.value)
            queue({ prompt: e.target.value })
          }}
          placeholder={meta.promptPlaceholder}
          className="w-full resize-y rounded-control border border-chip px-14 py-10 text-body leading-[1.4] text-ink outline-none placeholder:text-muted focus:border-orange focus:ring-2 focus:ring-orange/20"
        />
      </label>

      <div className="mt-14">
        <TypeFields
          card={card}
          prompt={prompt}
          data={data}
          set={(d) => {
            setData(d)
            queue({ data: d })
          }}
        />
      </div>

      {/* Shown in the student's session summary (Recall_3) */}
      <details className="group mt-16 rounded-control bg-paper px-16 py-10" open={!!(data.concept || data.understood || data.strengthen)}>
        <summary className="cursor-pointer text-caption text-subtle select-none">Session summary feedback (optional)</summary>
        <div className="mt-10 flex flex-col gap-8 pb-4">
          {(
            [
              ['concept', 'Concept', 'e.g. The role of a microcontroller'],
              ['understood', 'When answered well', 'e.g. You can explain how a microcontroller runs programmed instructions.'],
              ['strengthen', 'When it needs practice', 'e.g. Review how sensor input → program → output signal flows.'],
            ] as const
          ).map(([key, label, ph]) => (
            <label key={key} className="flex items-center gap-12">
              <span className="w-180 shrink-0 text-caption text-subtle">{label}</span>
              <input
                value={data[key] ?? ''}
                onChange={(e) => {
                  const d = { ...data, [key]: e.target.value }
                  setData(d)
                  queue({ data: d })
                }}
                placeholder={ph}
                className={input}
              />
            </label>
          ))}
        </div>
      </details>

      {problem && (
        <p className="mt-12 flex items-center gap-8 text-caption text-flame">
          <AlertCircle className="size-16 shrink-0" /> Hidden from students until done: {problem}
        </p>
      )}
      {(update.error || del.error) && <p className="mt-8 text-caption text-flame">{(update.error ?? del.error)!.message}</p>}
      </div>
    </li>
  )
}

const OPEN_KEY = 'risse.editor.ladder'

export function ProgressionEditor({ moduleId }: { moduleId: string }) {
  const cards = useRecallCards(moduleId)
  const create = useCreateRecallCard(moduleId)
  const reorder = useReorderRecallCards(moduleId)
  const [stage, setStage] = useState<Stage>('recall')
  const [dragId, setDragId] = useState<string | null>(null)
  const [overId, setOverId] = useState<string | null>(null)
  const all = cards.data ?? []
  const list = all.filter((c) => c.stage === stage)
  const meta = STAGES.find((s) => s.id === stage)!
  const panelId = useId()
  // Folded by default to keep the editor short; remembered across visits.
  const [open, setOpen] = useState(() => localStorage.getItem(OPEN_KEY) === 'open')
  useEffect(() => {
    localStorage.setItem(OPEN_KEY, open ? 'open' : 'closed')
  }, [open])
  const unfinished = all.filter((c) => missing(c) !== null).length
  const summary = STAGES.filter((s) => s.ready)
    .map((s) => `${s.label} ${all.filter((c) => c.stage === s.id).length}`)
    .join(' · ')

  return (
    <section className="mt-36">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((o) => !o)}
        className="group ml-28 flex w-[calc(100%-2.8rem)] items-center gap-14 rounded-card border border-muted bg-white px-24 py-16 text-left transition-colors hover:border-orange"
      >
        <span className="text-body leading-[1.2] font-bold text-orange">
          Progression ladder
          <span className="ml-14 font-normal text-muted">({all.length})</span>
        </span>
        <span className="min-w-0 flex-1 truncate text-caption text-subtle">
          {cards.isPending ? 'Loading…' : summary}
          {unfinished > 0 && <span className="ml-10 text-flame">· {unfinished} unfinished</span>}
        </span>
        <span className="text-caption text-subtle group-hover:text-ink">{open ? 'Hide' : 'Edit'}</span>
        <ChevronDown className={`size-20 shrink-0 text-subtle transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>

      <div id={panelId} hidden={!open}>
      <p className="mt-14 ml-28 text-caption text-subtle">
        One set of questions for the <strong className="font-bold text-ink">whole module</strong>, covering all its lessons.
        Students take them from this module’s star in Your Space once they finish the module. Each stage unlocks once
        every question in the one before it has been answered correctly.
      </p>

      {/* Stage tabs */}
      <div role="tablist" aria-label="Stage" className="mt-16 ml-28 flex flex-wrap items-center gap-8">
        {STAGES.map((s, i) => {
          const count = all.filter((c) => c.stage === s.id).length
          return (
            <div key={s.id} className="flex items-center gap-8">
              {i > 0 && <span aria-hidden className="h-px w-16 bg-muted" />}
              <button
                type="button"
                role="tab"
                aria-selected={stage === s.id}
                onClick={() => setStage(s.id)}
                className={`flex h-40 items-center gap-8 rounded-full px-18 text-body transition-colors ${
                  stage === s.id ? 'bg-orange text-paper shadow-glow' : 'bg-chip/60 text-ink hover:bg-chip'
                }`}
              >
                <span className={`text-caption ${stage === s.id ? 'text-paper/80' : 'text-subtle'}`}>{i + 1}</span>
                {s.label}
                {s.ready ? (
                  count > 0 && <span className={`text-caption ${stage === s.id ? 'text-paper/80' : 'text-subtle'}`}>({count})</span>
                ) : (
                  <Lock className="size-14 opacity-70" />
                )}
              </button>
            </div>
          )
        })}
      </div>

      <div role="tabpanel" className="mt-16 ml-28">
        {!meta.ready ? (
          <p className="rounded-card border border-dashed border-muted px-24 py-20 text-body text-subtle">
            {meta.label} is coming soon.
          </p>
        ) : (
          <>
            <p className="text-caption text-subtle">
              {meta.label} · {meta.blurb}: {typesForStage(stage).map((t) => QUESTION_TYPES[t].label).join(', ')}
            </p>
            {list.length > 1 && (
              <p className="mt-4 text-tiny text-muted">Drag a card by its handle, or use the arrows, to change the order students see.</p>
            )}
            <ul className="mt-12 flex flex-col gap-14">
              {list.map((c, i) => {
                const moveTo = (from: number, to: number) => {
                  const ids = list.map((x) => x.id)
                  ids.splice(to, 0, ids.splice(from, 1)[0])
                  reorder.mutate(ids)
                }
                const endDrag = () => {
                  setDragId(null)
                  setOverId(null)
                }
                return (
                  <QuestionCard
                    key={c.id}
                    card={c}
                    index={i}
                    moduleId={moduleId}
                    arrange={{
                      count: list.length,
                      onMove: (to) => moveTo(i, to),
                      dragging: dragId === c.id,
                      dropHere: !!dragId && dragId !== c.id && overId === c.id,
                      onDragStart: () => setDragId(c.id),
                      onDragOver: () => {
                        if (dragId) setOverId(c.id)
                      },
                      onDrop: () => {
                        const from = list.findIndex((x) => x.id === dragId)
                        if (from >= 0 && from !== i) moveTo(from, i)
                        endDrag()
                      },
                      onDragEnd: endDrag,
                    }}
                  />
                )
              })}
            </ul>
            {reorder.error && <p className="mt-8 text-caption text-flame">Couldn’t save the new order: {reorder.error.message}</p>}
            {list.length === 0 && !cards.isPending && (
              <p className="rounded-card border border-dashed border-muted px-24 py-20 text-body text-subtle">
                No {meta.label} questions yet. Add one below.
              </p>
            )}
            <div className="mt-14 flex flex-wrap items-center gap-10">
              {typesForStage(stage).map((t) => (
                <button
                  key={t}
                  type="button"
                  disabled={create.isPending || cards.isPending}
                  onClick={() => create.mutate({ stage, type: t, data: defaultData(t), position: all.length })}
                  className="flex h-40 items-center gap-8 rounded-full border border-muted px-16 text-body text-ink hover:border-orange hover:bg-orange/5 disabled:opacity-60"
                >
                  <Plus className="size-18 text-orange" /> {QUESTION_TYPES[t].label}
                </button>
              ))}
            </div>
          </>
        )}
        {(cards.error || create.error) && <p className="mt-8 text-caption text-flame">{(cards.error ?? create.error)!.message}</p>}
      </div>
      </div>
    </section>
  )
}
