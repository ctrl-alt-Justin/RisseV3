import { ArrowDown, ArrowUp, Check, GripVertical, X } from 'lucide-react'
import { useLayoutEffect, useMemo, useRef, useState, type PointerEvent } from 'react'
import { indexed, parseBlanks, shuffled, type Answer, type Question } from '../lib/questions'

/*
 * Answer area for one progression question, by type. After "Check",
 * `result` is set and the right/wrong choices are highlighted.
 */

type Props = {
  q: Question
  answer: Answer
  onAnswer: (a: Answer) => void
  /** null until checked; then whether the answer was right. */
  result: boolean | null
}

const LETTERS = 'ABCDEFGH'

function Choices({
  name,
  options,
  value,
  correct,
  result,
  onPick,
}: {
  name: string
  options: { text: string; i: number }[]
  value: number | undefined
  correct: number | undefined
  result: boolean | null
  onPick: (i: number) => void
}) {
  const checked = result !== null
  return (
    <div role="radiogroup" aria-label={name} className="flex max-w-1000 flex-col gap-12">
      {options.map((o, k) => {
        const picked = value === o.i
        const isRight = checked && o.i === correct
        const isWrong = checked && picked && o.i !== correct
        return (
          <button
            key={o.i}
            type="button"
            role="radio"
            aria-checked={picked}
            disabled={checked}
            onClick={() => onPick(o.i)}
            className={`flex min-h-62 items-center gap-16 rounded-[1.8rem] border-2 px-20 py-12 text-left text-body leading-[1.3] text-ink transition-colors ${
              isRight
                ? 'border-[#2e7d32] bg-[#2e7d32]/8'
                : isWrong
                  ? 'border-flame bg-flame/8'
                  : picked
                    ? 'border-orange bg-orange/8'
                    : 'border-chip bg-white hover:border-muted'
            } disabled:cursor-default`}
          >
            <span
              className={`flex size-32 shrink-0 items-center justify-center rounded-full text-caption font-bold ${
                isRight ? 'bg-[#2e7d32] text-paper' : isWrong ? 'bg-flame text-paper' : picked ? 'bg-orange text-paper' : 'bg-chip text-subtle'
              }`}
            >
              {isRight ? <Check className="size-18" /> : isWrong ? <X className="size-18" /> : LETTERS[k]}
            </span>
            {o.text}
          </button>
        )
      })}
    </div>
  )
}

const textInput =
  'rounded-[1.4rem] border border-muted bg-[#fcfcfc] px-20 text-body text-ink caret-orange outline-none placeholder:text-muted focus:border-orange focus:ring-2 focus:ring-orange/20 disabled:bg-paper'

/**
 * Rank 1–5: drag a row (mouse, pen or touch) to its place, or use the arrows.
 * Rows reorder live while dragging; the dragged row follows the pointer.
 */
function RankList({
  labels,
  order,
  rightAt,
  checked,
  onChange,
}: {
  labels: string[]
  /** Item indices in the student's current order. */
  order: number[]
  rightAt: number[]
  checked: boolean
  onChange: (order: number[]) => void
}) {
  const listRef = useRef<HTMLOListElement>(null)
  const rows = useRef(new Map<number, HTMLLIElement>())
  // Pointer position (y, relative to the list) and where the row was grabbed.
  const drag = useRef<{ item: number; grab: number; y: number } | null>(null)
  const [dragging, setDragging] = useState<number | null>(null)

  /** Keep the dragged row under the pointer, wherever its slot now is. */
  const place = () => {
    const d = drag.current
    const el = d && rows.current.get(d.item)
    if (d && el) el.style.transform = `translateY(${d.y - d.grab - el.offsetTop}px)`
  }
  useLayoutEffect(place)

  const move = (k: number, dir: -1 | 1) => {
    const next = [...order]
    ;[next[k], next[k + dir]] = [next[k + dir], next[k]]
    onChange(next)
  }

  const onPointerDown = (e: PointerEvent<HTMLLIElement>, item: number) => {
    if (checked || e.button !== 0 || (e.target as HTMLElement).closest('button')) return
    const el = rows.current.get(item)
    const list = listRef.current
    if (!el || !list) return
    e.preventDefault()
    e.currentTarget.setPointerCapture(e.pointerId)
    const y = e.clientY - list.getBoundingClientRect().top
    drag.current = { item, grab: y - el.offsetTop, y }
    setDragging(item)
  }
  const onPointerMove = (e: PointerEvent<HTMLLIElement>) => {
    const d = drag.current
    const list = listRef.current
    const el = d && rows.current.get(d.item)
    if (!d || !list || !el) return
    d.y = e.clientY - list.getBoundingClientRect().top
    // The dragged row goes after every other row whose middle is above its own middle.
    const middle = d.y - d.grab + el.offsetHeight / 2
    const others = order.filter((x) => x !== d.item)
    const slot = others.filter((x) => {
      const r = rows.current.get(x)
      return r ? r.offsetTop + r.offsetHeight / 2 < middle : false
    }).length
    const next = [...others.slice(0, slot), d.item, ...others.slice(slot)]
    if (next.some((x, k) => x !== order[k])) onChange(next)
    else place()
  }
  const onPointerUp = () => {
    const d = drag.current
    const el = d && rows.current.get(d.item)
    el?.style.removeProperty('transform')
    drag.current = null
    setDragging(null)
  }

  return (
    <ol ref={listRef} className="relative flex max-w-1000 flex-col gap-12" aria-label="Rank the items">
      {order.map((i, k) => {
        const ok = checked && rightAt[k] === i
        const lifted = dragging === i
        return (
          <li
            key={i}
            ref={(el) => {
              if (el) rows.current.set(i, el)
              else rows.current.delete(i)
            }}
            onPointerDown={(e) => onPointerDown(e, i)}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerUp}
            className={`relative flex min-h-60 items-center gap-14 rounded-[1.8rem] border-2 bg-white px-16 py-8 text-body text-ink select-none ${
              checked
                ? ok
                  ? 'border-[#2e7d32]'
                  : 'border-flame'
                : lifted
                  ? 'z-10 cursor-grabbing border-orange shadow-[0_0.8rem_2rem_rgb(0_0_0/0.18)]'
                  : 'cursor-grab touch-none border-chip hover:border-muted'
            }`}
          >
            {!checked && <GripVertical aria-hidden className="-mr-6 size-20 shrink-0 text-muted" />}
            <span className="flex size-36 shrink-0 items-center justify-center rounded-full bg-indigo text-body font-bold text-paper">{k + 1}</span>
            <span className="min-w-0 flex-1">{labels[i]}</span>
            {!checked && (
              <>
                <button
                  type="button"
                  disabled={k === 0}
                  onClick={() => move(k, -1)}
                  aria-label={`Move “${labels[i]}” up`}
                  className="flex size-36 items-center justify-center rounded-full text-subtle hover:bg-chip/60 hover:text-ink disabled:opacity-25"
                >
                  <ArrowUp className="size-20" />
                </button>
                <button
                  type="button"
                  disabled={k === order.length - 1}
                  onClick={() => move(k, 1)}
                  aria-label={`Move “${labels[i]}” down`}
                  className="flex size-36 items-center justify-center rounded-full text-subtle hover:bg-chip/60 hover:text-ink disabled:opacity-25"
                >
                  <ArrowDown className="size-20" />
                </button>
              </>
            )}
            {checked && (ok ? <Check className="size-22 text-[#2e7d32]" /> : <X className="size-22 text-flame" />)}
          </li>
        )
      })}
    </ol>
  )
}

export function QuestionPlayer({ q, answer, onAnswer, result }: Props) {
  const d = q.data
  const checked = result !== null
  const options = useMemo(() => shuffled(indexed(d.options), q.id), [d.options, q.id])
  const reasons = useMemo(() => shuffled(indexed(d.reasons), `${q.id}:r`), [d.reasons, q.id])

  switch (q.type) {
    case 'multiple_choice':
      return <Choices name="Choices" options={options} value={answer.choice} correct={d.correct} result={result} onPick={(i) => onAnswer({ choice: i })} />

    case 'identification':
      return (
        <input
          autoFocus
          value={answer.text ?? ''}
          disabled={checked}
          onChange={(e) => onAnswer({ text: e.target.value })}
          placeholder="Type your answer…"
          aria-label="Your answer"
          className={`h-68 w-full max-w-1000 ${textInput} ${
            checked ? (result ? 'border-2 border-[#2e7d32]' : 'border-2 border-flame') : ''
          }`}
        />
      )

    case 'fill_blank': {
      const parts = parseBlanks(q.prompt)
      return (
        <p className="text-[3rem] leading-[2.1] text-ink">
          {parts.map((p, i) =>
            'text' in p ? (
              <span key={i}>{p.text}</span>
            ) : (
              <input
                key={i}
                autoFocus={p.blank === 0}
                value={answer.blanks?.[p.blank] ?? ''}
                disabled={checked}
                onChange={(e) => {
                  const blanks = [...(answer.blanks ?? [])]
                  blanks[p.blank] = e.target.value
                  onAnswer({ blanks })
                }}
                aria-label={`Blank ${p.blank + 1}`}
                style={{ width: `${Math.max(8, Math.max(...p.accepts.map((a) => a.length)) + 2)}ch` }}
                className="mx-6 inline-block h-48 rounded-thumb border-b-3 border-orange bg-orange/8 px-10 text-center align-baseline text-[2.6rem] text-ink outline-none focus:bg-orange/15 disabled:bg-transparent"
              />
            ),
          )}
        </p>
      )
    }

    case 'rank':
      return (
        <RankList
          labels={d.items ?? []}
          order={answer.order ?? []} // starts shuffled: see initialAnswer()
          rightAt={indexed(d.items).map((x) => x.i)}
          checked={checked}
          onChange={(order) => onAnswer({ order })}
        />
      )

    case 'two_tier':
      return (
        <div className="flex flex-col gap-36">
          <div>
            <p className="mb-14 text-caption font-bold text-subtle">Tier 1 · Your answer</p>
            <Choices
              name="Answer"
              options={options}
              value={answer.choice}
              correct={d.correct}
              result={result}
              onPick={(i) => onAnswer({ ...answer, choice: i })}
            />
          </div>
          <div>
            <p className="mb-14 text-caption font-bold text-subtle">Tier 2 · {d.reasonPrompt || 'Which reason best explains your answer?'}</p>
            <Choices
              name="Reason"
              options={reasons}
              value={answer.reason}
              correct={d.correctReason}
              result={result}
              onPick={(i) => onAnswer({ ...answer, reason: i })}
            />
          </div>
        </div>
      )

    case 'whos_right': {
      const claims = (d.claims ?? []).map((c, i) => ({ ...c, i })).filter((c) => c.name.trim() && c.claim.trim())
      return (
        <div role="radiogroup" aria-label="Who’s right?" className="grid max-w-1150 grid-cols-2 gap-18">
          {claims.map((c) => {
            const picked = answer.choice === c.i
            const isRight = checked && c.i === d.correct
            const isWrong = checked && picked && c.i !== d.correct
            return (
              <button
                key={c.i}
                type="button"
                role="radio"
                aria-checked={picked}
                disabled={checked}
                onClick={() => onAnswer({ choice: c.i })}
                className={`flex items-start gap-14 rounded-[2rem] border-2 p-16 text-left transition-colors disabled:cursor-default ${
                  isRight
                    ? 'border-[#2e7d32] bg-[#2e7d32]/8'
                    : isWrong
                      ? 'border-flame bg-flame/8'
                      : picked
                        ? 'border-orange bg-orange/8'
                        : 'border-chip bg-white hover:border-muted'
                }`}
              >
                <span className="flex size-48 shrink-0 items-center justify-center rounded-full bg-periwinkle text-heading font-bold text-paper">
                  {c.name.trim()[0]?.toUpperCase()}
                </span>
                <span className="min-w-0">
                  <span className="flex items-center gap-8 text-body font-bold text-ink">
                    {c.name}
                    {isRight && <Check className="size-18 text-[#2e7d32]" />}
                    {isWrong && <X className="size-18 text-flame" />}
                  </span>
                  <span className="mt-6 block rounded-[1.4rem] rounded-tl-[0.4rem] bg-paper px-14 py-10 text-body leading-[1.35] text-ink">
                    “{c.claim}”
                  </span>
                </span>
              </button>
            )
          })}
        </div>
      )
    }
  }
}
