import { Check, Lock } from 'lucide-react'
import moduleDusk from '../assets/figma/module-dusk.svg'
import orbFlame from '../assets/figma/orb-flame.svg'
import orbGold from '../assets/figma/orb-gold.svg'
import type { LessonStatus } from '../data/learn'
import type { LessonPrerequisite, ModuleLesson } from '../lib/database.types'
import { ORB, unitPx, useBoxSize } from '../lib/orbGeometry'
import { arrangeLessons, type LabelSide } from '../lib/lessonLayout'

/*
 * Lesson nodes as drawn in Figma MODULES_2: soft glowing orbs joined by
 * glowing lines, on the warm "dusk" backdrop.
 */

/** One glowing orb. The SVG carries blur padding, so it's outset by Figma's −16.67%. */
export function Orb({ tone, dim = false }: { tone: 'flame' | 'gold'; dim?: boolean }) {
  return (
    <span className={`absolute inset-0 ${dim ? 'opacity-40 grayscale-[60%]' : ''}`}>
      <span className="absolute block" style={{ inset: '-16.67%' }}>
        <img src={tone === 'gold' ? orbGold : orbFlame} alt="" draggable={false} className="block size-full max-w-none" />
      </span>
    </span>
  )
}

/** Shared SVG defs: the soft glow used on every connecting line. */
export function OrbLineDefs({ id = 'orb-glow' }: { id?: string }) {
  return (
    <defs>
      <filter id={id} x="-20%" y="-20%" width="140%" height="140%">
        <feGaussianBlur stdDeviation="3.5" result="blur" />
        <feMerge>
          <feMergeNode in="blur" />
          <feMergeNode in="SourceGraphic" />
        </feMerge>
      </filter>
    </defs>
  )
}

/** The warm MODULES_2 backdrop (paper + blurred dusk shapes), fixed behind a page. */
export function ModuleBackdrop() {
  return (
    <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-paper">
      <div className="absolute" style={{ left: '-131.4rem', top: '-25.5rem', width: '344.66rem', height: '192.6rem' }}>
        <span className="absolute block" style={{ inset: '-5.79% -4.92% -7.98% -5.07%' }}>
          <img src={moduleDusk} alt="" className="block size-full max-w-none" />
        </span>
      </div>
    </div>
  )
}

type GraphProps = {
  lessons: ModuleLesson[]
  prerequisites: LessonPrerequisite[]
  status: Map<string, LessonStatus>
  currentId: string | null
  onOpen: (id: string) => void
}

const LABEL_CLASS: Record<LabelSide, string> = {
  below: 'top-full left-1/2 mt-10 -translate-x-1/2 text-center',
  above: 'bottom-full left-1/2 mb-10 -translate-x-1/2 text-center',
  right: 'top-1/2 left-full ml-10 -translate-y-1/2 text-left',
  left: 'top-1/2 right-full mr-10 -translate-y-1/2 text-right',
}
/** Same sides, 5 px further out: the current orb is scaled to 115%, so its label keeps the same visible gap. */
const CURRENT_LABEL_CLASS: Record<LabelSide, string> = {
  below: 'top-full left-1/2 mt-15 -translate-x-1/2 text-center',
  above: 'bottom-full left-1/2 mb-15 -translate-x-1/2 text-center',
  right: 'top-1/2 left-full ml-15 -translate-y-1/2 text-left',
  left: 'top-1/2 right-full mr-15 -translate-y-1/2 text-right',
}

/** Student view of a module's lessons (read-only). */
export function LessonGraph({ lessons, prerequisites, status, currentId, onOpen }: GraphProps) {
  const [ref, size] = useBoxSize<HTMLDivElement>()
  const byId = new Map(lessons.map((l) => [l.id, l]))
  const u = unitPx()
  const r = (ORB / 2) * u
  const { pos, sides } = arrangeLessons(lessons, size.w, size.h, u, ORB)

  return (
    <div ref={ref} className="relative size-full">
      <svg className="pointer-events-none absolute inset-0 size-full overflow-visible" aria-hidden>
        <OrbLineDefs id="student-orb" />
        {prerequisites.map((p) => {
          const a = byId.get(p.requires_id)
          const b = byId.get(p.lesson_id)
          if (!a || !b) return null
          const { x: x1, y: y1 } = pos.get(a.id)!
          const { x: x2, y: y2 } = pos.get(b.id)!
          const len = Math.hypot(x2 - x1, y2 - y1) || 1
          const [ux, uy] = [(x2 - x1) / len, (y2 - y1) / len]
          const locked = status.get(b.id) === 'locked'
          return (
            <line
              key={`${p.requires_id}-${p.lesson_id}`}
              x1={x1 + ux * r * 0.6}
              y1={y1 + uy * r * 0.6}
              x2={x2 - ux * r * 0.6}
              y2={y2 - uy * r * 0.6}
              // Every line is the soft pink of the locked lines; locked ones stay dashed.
              stroke="#f72585"
              strokeWidth={3}
              strokeLinecap="round"
              strokeDasharray={locked ? '2 8' : undefined}
              opacity={0.45}
              filter="url(#student-orb)"
            />
          )
        })}
      </svg>

      {lessons.map((l, i) => {
        const s = status.get(l.id) ?? 'locked'
        const current = l.id === currentId
        return (
          <div
            key={l.id}
            className="absolute -translate-x-1/2 -translate-y-1/2"
            style={{ left: pos.get(l.id)!.x, top: pos.get(l.id)!.y }}
          >
            <button
              type="button"
              onClick={() => onOpen(l.id)}
              aria-label={`Lesson ${i + 1}: ${l.title} (${s === 'done' ? 'completed' : s === 'locked' ? 'locked' : 'ready'})`}
              className={`relative block rounded-full transition-transform duration-200 focus-visible:outline-2 focus-visible:outline-offset-8 focus-visible:outline-orange ${
                s === 'locked' ? 'cursor-not-allowed' : 'hover:scale-115'
              } ${current ? 'scale-115' : ''}`}
              style={{ width: `${ORB / 10}rem`, height: `${ORB / 10}rem` }}
            >
              {/* The current lesson is the orange orb; every other lesson (done, ready, locked) is pink. */}
              <Orb tone={current ? 'gold' : 'flame'} dim={s === 'locked'} />
              {s === 'locked' && <Lock className="absolute top-1/2 left-1/2 size-18 -translate-1/2 text-ink/60" />}
              {s === 'done' && (
                <span className="absolute -right-4 -bottom-4 flex size-22 items-center justify-center rounded-full bg-white shadow-card">
                  <Check className="size-14 text-orange" strokeWidth={3} />
                </span>
              )}
              {current && (
                <span className="absolute -inset-10 animate-ping rounded-full border-2 border-flame/50" aria-hidden />
              )}
            </button>
            <span
              className={`pointer-events-none absolute w-max max-w-190 text-caption leading-[1.3] ${
                (current ? CURRENT_LABEL_CLASS : LABEL_CLASS)[sides.get(l.id) ?? 'below']
              } ${
                s === 'locked' ? 'text-muted' : 'text-ink'
              } ${current ? 'font-bold' : ''}`}
            >
              {l.title}
            </span>
          </div>
        )
      })}
    </div>
  )
}
