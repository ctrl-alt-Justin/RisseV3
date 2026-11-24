import { Plus } from 'lucide-react'
import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import moduleDusk from '../../assets/figma/module-dusk.svg'
import type { LessonPrerequisite, ModuleLesson } from '../../lib/database.types'
import { ORB } from '../../lib/orbGeometry'
import { Orb, OrbLineDefs } from '../LessonOrbs'

/*
 * The lesson map, styled like Figma MODULES_2: each lesson is a glowing orb and
 * each prerequisite is a glowing line joining the two lessons.
 * Positions are stored as fractions (0–1) of the map so they survive resizing.
 * Drag to arrange; click (or Enter) to edit; arrow keys nudge the focused lesson.
 */

const NODE = ORB
const MAP_HEIGHT = 480

type Props = {
  lessons: ModuleLesson[]
  prerequisites: LessonPrerequisite[]
  selectedId: string | null
  onSelect: (id: string) => void
  onMove: (id: string, x: number, y: number) => void
  onAdd: () => void
  adding: boolean
}

const clamp = (v: number) => Math.min(0.97, Math.max(0.03, v))

export function LessonMap({ lessons, prerequisites, selectedId, onSelect, onMove, onAdd, adding }: Props) {
  const boxRef = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState({ w: 1, h: 1 })
  const [drag, setDrag] = useState<{ id: string; x: number; y: number; moved: boolean } | null>(null)
  const start = useRef<{ px: number; py: number; x: number; y: number } | null>(null)

  useEffect(() => {
    const el = boxRef.current
    if (!el) return
    const ro = new ResizeObserver(([entry]) => setSize({ w: entry.contentRect.width, h: entry.contentRect.height }))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const pos = (l: ModuleLesson) => (drag?.id === l.id ? { x: drag.x, y: drag.y } : { x: l.x, y: l.y })
  const byId = new Map(lessons.map((l) => [l.id, l]))
  const rootPx = parseFloat(getComputedStyle(document.documentElement).fontSize) / 10 // px per design unit
  const r = (NODE / 2) * rootPx

  const onPointerDown = (e: PointerEvent<HTMLButtonElement>, l: ModuleLesson) => {
    if (e.button !== 0) return
    e.currentTarget.setPointerCapture(e.pointerId)
    start.current = { px: e.clientX, py: e.clientY, x: l.x, y: l.y }
    setDrag({ id: l.id, x: l.x, y: l.y, moved: false })
  }
  const onPointerMove = (e: PointerEvent<HTMLButtonElement>) => {
    if (!drag || !start.current) return
    const dx = e.clientX - start.current.px
    const dy = e.clientY - start.current.py
    const moved = drag.moved || Math.hypot(dx, dy) > 4
    setDrag({
      id: drag.id,
      x: clamp(start.current.x + dx / size.w),
      y: clamp(start.current.y + dy / size.h),
      moved,
    })
  }
  const onPointerUp = () => {
    if (!drag) return
    if (drag.moved) onMove(drag.id, drag.x, drag.y)
    else onSelect(drag.id)
    setDrag(null)
    start.current = null
  }
  const onKeyDown = (e: KeyboardEvent<HTMLButtonElement>, l: ModuleLesson) => {
    const step = e.shiftKey ? 0.05 : 0.01
    const delta = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[e.key]
    if (!delta) return
    e.preventDefault()
    onMove(l.id, clamp(l.x + delta[0]), clamp(l.y + delta[1]))
  }

  return (
    <div
      className="relative overflow-hidden rounded-card border border-chip bg-paper"
      style={{ height: `${MAP_HEIGHT / 10}rem` }}
    >
      <img src={moduleDusk} alt="" className="pointer-events-none absolute inset-0 size-full object-cover" />

      <div ref={boxRef} className="absolute inset-x-40 top-40 bottom-56">
        {/* Prerequisite connections */}
        <svg className="pointer-events-none absolute inset-0 size-full overflow-visible" aria-hidden>
          <OrbLineDefs id="mentor-orb" />
          {prerequisites.map((p) => {
            const a = byId.get(p.requires_id)
            const b = byId.get(p.lesson_id)
            if (!a || !b) return null
            const pa = pos(a)
            const pb = pos(b)
            const x1 = pa.x * size.w
            const y1 = pa.y * size.h
            const x2 = pb.x * size.w
            const y2 = pb.y * size.h
            const len = Math.hypot(x2 - x1, y2 - y1) || 1
            const ux = (x2 - x1) / len
            const uy = (y2 - y1) / len
            const highlight = selectedId === p.lesson_id || selectedId === p.requires_id
            return (
              <line
                key={`${p.requires_id}-${p.lesson_id}`}
                x1={x1 + ux * r * 0.6}
                y1={y1 + uy * r * 0.6}
                x2={x2 - ux * r * 0.6}
                y2={y2 - uy * r * 0.6}
                stroke="#f72585"
                strokeWidth={3}
                strokeLinecap="round"
                opacity={highlight ? 1 : 0.6}
                filter="url(#mentor-orb)"
              />
            )
          })}
        </svg>

        {/* Lesson stars */}
        {lessons.map((l, i) => {
          const p = pos(l)
          const selected = l.id === selectedId
          return (
            <div
              key={l.id}
              className="absolute -translate-x-1/2 -translate-y-1/2"
              style={{ left: p.x * size.w, top: p.y * size.h, zIndex: drag?.id === l.id ? 10 : 1 }}
            >
              <button
                type="button"
                aria-label={`Lesson ${i + 1}: ${l.title}`}
                aria-pressed={selected}
                onPointerDown={(e) => onPointerDown(e, l)}
                onPointerMove={onPointerMove}
                onPointerUp={onPointerUp}
                onPointerCancel={() => setDrag(null)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault()
                    onSelect(l.id)
                  } else onKeyDown(e, l)
                }}
                className={`relative block touch-none rounded-full transition-transform focus-visible:outline-2 focus-visible:outline-offset-6 focus-visible:outline-orange ${
                  drag?.id === l.id ? 'scale-125 cursor-grabbing' : 'cursor-grab hover:scale-115'
                } ${selected ? 'scale-125' : ''}`}
                style={{ width: `${NODE / 10}rem`, height: `${NODE / 10}rem` }}
              >
                <Orb tone={i === 0 ? 'gold' : 'flame'} />
                {selected && <span className="absolute -inset-8 rounded-full border-2 border-orange" aria-hidden />}
              </button>
              <span
                className={`pointer-events-none absolute top-full left-1/2 mt-12 max-w-220 -translate-x-1/2 truncate text-center text-body whitespace-nowrap text-ink ${
                  selected ? 'font-bold' : ''
                }`}
              >
                {l.title}
              </span>
            </div>
          )
        })}

        {lessons.length === 0 && (
          <p className="absolute inset-0 flex items-center justify-center text-body text-subtle">
            No lessons yet. Add your first lesson to start the map.
          </p>
        )}
      </div>

      <div className="absolute right-20 bottom-16 left-24 flex items-center justify-between">
        <p className="text-caption text-subtle">Drag lessons to arrange · Lines connect each lesson to its prerequisites</p>
        <button
          type="button"
          onClick={onAdd}
          disabled={adding}
          className="flex h-40 items-center gap-8 rounded-full bg-orange px-18 text-body text-paper shadow-glow transition-colors hover:bg-flame disabled:opacity-60"
        >
          <Plus className="size-20" /> {adding ? 'Adding…' : 'Add lesson'}
        </button>
      </div>
    </div>
  )
}
