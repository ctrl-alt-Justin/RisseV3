import { useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import bg from '../../assets/bg.webp'
import accountIcon from '../../assets/figma/icon-account.svg'
import bellIcon from '../../assets/figma/icon-bell.svg'
import { SIDEBAR_MOTION } from '../../components/motion'
import { StarArt } from '../../components/StarArt'
import { IconButton } from '../../components/ui'
import { useLayout } from '../../components/useLayout'
import { NO_SUBJECT, useClassStandings, type ClassStar, type Standings } from '../../data/standings'
import { layoutConstellation } from '../../lib/constellation'
import { CLASS_STAGES, classStage } from '../../lib/standings'
import { starVariant } from '../../lib/stars'

/*
 * Your Space for mentors: the mentor's teaching as a night sky.
 *   • Each subject is a region of the sky (subjects by name).
 *   • Each class / section is a star in its subject's region (by name — never ranked),
 *     and a subject's sections are joined into one constellation.
 *   • Brightness = share of the class that mastered its modules; colour = the
 *     stage most of the class is at; lines light up as both sections finish
 *     their lessons (see lib/standings.ts).
 *   • Clicking a star opens that class.
 */

const rem = (px: number) => `${px / 10}rem`
/** The sky, in 1920×1080 frame px (below the title, above the legend). */
const SKY = { x: 400, y: 160, w: 1420, h: 740 }
const STAR = 52
/** Room a star needs around its centre: orb plus its two-line label. */
const ROOM = STAR / 2 + 60
/** Region glows, cycling through the brand colours. */
const NEBULA = ['#7678ed', '#f72585', '#f7b801', '#3d348b', '#f18701']

type Box = { x: number; y: number; w: number; h: number }
type Placed = { star: ClassStar; x: number; y: number }
type Region = { name: string; box: Box; stars: Placed[]; links: [Placed, Placed][]; tint: string }

/** Lay the subjects out as a grid of regions, and each subject's classes as a small constellation inside it. */
function arrange(data: Standings): Region[] {
  const n = data.subjects.length
  if (!n) return []
  const cols = n <= 3 ? n : n === 4 ? 2 : n <= 6 ? 3 : 4
  const rows = Math.ceil(n / cols)
  const cw = SKY.w / cols
  const ch = SKY.h / rows
  return data.subjects.map((subject, i) => {
    const row = Math.floor(i / cols)
    const inRow = Math.min(cols, n - row * cols)
    const col = i % cols
    const box = { x: SKY.x + (cols - inRow) * (cw / 2) + col * cw, y: SKY.y + row * ch, w: cw, h: ch }
    // Stars sit below the subject's title, clear of the region's edges.
    const inner = { x: box.x + 60, y: box.y + 90, w: box.w - 120, h: box.h - 160 }
    const classes = subject.classes
    const ids = classes.map((c) => c.id)
    // Sections join up in name order, flowing left to right.
    const chain = ids.slice(1).map((id, k) => ({ module_id: id, other_id: ids[k], kind: 'prerequisite' as const }))
    const pos =
      ids.length === 1
        ? new Map([[ids[0], { x: 0.5, y: 0.5 }]])
        : layoutConstellation(ids, chain, inner.w / inner.h, undefined, new Map(ids.map((id) => [id, ROOM / inner.h])))
    const stars = classes.map((star) => {
      const p = pos.get(star.id) ?? { x: 0.5, y: 0.5 }
      return { star, x: inner.x + p.x * inner.w, y: inner.y + p.y * inner.h }
    })
    return {
      name: subject.name,
      box,
      stars,
      links: stars.slice(1).map((s, k): [Placed, Placed] => [stars[k], s]),
      tint: NEBULA[i % NEBULA.length],
    }
  })
}

function summary(c: ClassStar) {
  if (!c.studentCount) return 'No students yet'
  if (!c.moduleCount) return 'No modules yet'
  return `${Math.round(c.mastery * 100)}% mastered · ${c.studentCount} ${c.studentCount === 1 ? 'student' : 'students'}`
}

function ClassStarButton({ placed, onOpen }: { placed: Placed; onOpen: () => void }) {
  const { star, x, y } = placed
  const look = classStage(star.stage)
  const empty = !star.studentCount || !star.moduleCount
  const detail = empty
    ? summary(star)
    : `${summary(star)}. Most are at ${look.label}${star.flagged ? `. ${star.flagged} flagged` : ''}`
  return (
    <>
      <button
        type="button"
        onClick={onOpen}
        aria-label={`${star.name}: ${detail}. Open class`}
        title={detail}
        className="group absolute -translate-1/2 rounded-full transition-transform duration-300 hover:scale-115 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
        style={{ left: rem(x), top: rem(y), width: rem(STAR), height: rem(STAR) }}
      >
        {/* Brightness: dim when few have mastered it, fully lit for the whole class. */}
        <span
          className="absolute inset-0 transition-opacity duration-500 group-hover:opacity-100!"
          style={{ opacity: 0.25 + 0.75 * star.mastery }}
        >
          <StarArt color={look.color} variant={starVariant(star.id)} />
        </span>
      </button>
      <span
        className="pointer-events-none absolute -translate-x-1/2 text-center text-body leading-[1.2] whitespace-nowrap text-white"
        style={{ left: rem(x), top: rem(y + STAR / 2 + 18) }}
      >
        {star.name}
        <span className="mt-2 block text-tiny text-white/65">
          {summary(star)}
          {star.flagged > 0 && <span className="text-pink"> · {star.flagged} flagged</span>}
        </span>
      </span>
    </>
  )
}

function Legend() {
  return (
    <div className="flex flex-wrap items-center gap-x-22 gap-y-8 text-caption text-white/85">
      <span className="text-white/60">Most of the class is at</span>
      {CLASS_STAGES.map((s) => (
        <span key={s.id} className="flex items-center gap-8">
          <span className="size-12 rounded-full" style={{ background: s.swatch, boxShadow: `0 0 0.8rem ${s.swatch}` }} />
          {s.label}
        </span>
      ))}
      <span className="text-white/60">· Brighter = more of the class has mastered its modules</span>
    </div>
  )
}

export function MentorHome() {
  const { collapsed } = useLayout()
  const navigate = useNavigate()
  const standings = useClassStandings()
  const regions = useMemo(() => (standings.data ? arrange(standings.data) : []), [standings.data])

  return (
    <>
      <div className="pointer-events-none fixed inset-0 -z-10 bg-night">
        <img src={bg} alt="" className="size-full object-cover" />
      </div>

      <div className="absolute inset-0 overflow-hidden">
        {/* The sky: a 1920×1080 design frame centred on screen (shifts with the sidebar) */}
        {regions.length > 0 && (
          <div
            className={`absolute top-1/2 left-1/2 h-1080 w-1920 transition-transform ${SIDEBAR_MOTION}`}
            style={{ transform: `translate(-50%, -50%) translateX(${collapsed ? rem(-113) : '0rem'})` }}
          >
            {regions.map((r) => (
              <section key={r.name} aria-label={r.name}>
                {/* Region: a faint nebula behind the subject's stars */}
                <div
                  className="pointer-events-none absolute"
                  style={{
                    left: rem(r.box.x + 20),
                    top: rem(r.box.y + 20),
                    width: rem(r.box.w - 40),
                    height: rem(r.box.h - 40),
                    background: `radial-gradient(closest-side, ${r.tint}2e, ${r.tint}10 60%, transparent)`,
                  }}
                  aria-hidden
                />
                <h2
                  className="absolute -translate-x-1/2 text-center font-display text-heading leading-none font-normal whitespace-nowrap text-white/90"
                  style={{ left: rem(r.box.x + r.box.w / 2), top: rem(r.box.y + 30) }}
                >
                  {r.name}
                  <span className="mt-6 block font-sans text-caption text-white/55">
                    {r.name === NO_SUBJECT
                      ? 'Set a subject on the class page'
                      : `${r.stars.length} ${r.stars.length === 1 ? 'class' : 'classes'}`}
                  </span>
                </h2>

                <svg viewBox="0 0 1920 1080" className="pointer-events-none absolute inset-0 size-full" aria-hidden>
                  {r.links.map(([a, b]) => {
                    // Lights up as both sections finish their lessons.
                    const lit = Math.min(a.star.completed, b.star.completed)
                    const len = Math.hypot(b.x - a.x, b.y - a.y) || 1
                    const [ux, uy] = [(b.x - a.x) / len, (b.y - a.y) / len]
                    const pad = STAR * 0.65
                    return (
                      <line
                        key={`${a.star.id}-${b.star.id}`}
                        x1={a.x + ux * pad}
                        y1={a.y + uy * pad}
                        x2={b.x - ux * pad}
                        y2={b.y - uy * pad}
                        stroke={lit > 0 ? '#f7b801' : '#ffffff'}
                        strokeOpacity={0.15 + 0.65 * lit}
                        strokeWidth={3}
                        strokeLinecap="round"
                        className="transition-[stroke-opacity] duration-500"
                      />
                    )
                  })}
                </svg>

                {r.stars.map((p) => (
                  <ClassStarButton key={p.star.id} placed={p} onOpen={() => navigate(`/classes/${p.star.id}`)} />
                ))}
              </section>
            ))}

            <div className="absolute bottom-110" style={{ left: rem(SKY.x) }}>
              <Legend />
            </div>
          </div>
        )}

        <h1
          className={`absolute top-88 left-389 font-display text-display leading-none font-normal whitespace-nowrap text-white transition-transform ${SIDEBAR_MOTION}`}
          style={{ transform: `translate(${collapsed ? rem(-199) : '0rem'}, -50%)` }}
        >
          Your Space
        </h1>

        <IconButton icon={bellIcon} label="Notifications" className="absolute top-64 right-140" />
        <IconButton
          icon={accountIcon}
          label="Your profile"
          onClick={() => navigate('/profile')}
          className="absolute top-64 right-82"
        />

        {standings.isPending && (
          <p className="absolute top-1/2 left-1/2 -translate-1/2 text-body text-white/70">Loading your classes…</p>
        )}
        {standings.error && (
          <p role="alert" className="absolute top-1/2 left-1/2 -translate-1/2 rounded-control bg-night/70 px-24 py-14 text-body text-white">
            Couldn’t load your classes.{' '}
            <button type="button" onClick={() => standings.refetch()} className="text-gold underline-offset-4 hover:underline">
              Try again
            </button>
          </p>
        )}
        {standings.data && regions.length === 0 && (
          <div className="absolute top-1/2 left-1/2 flex -translate-1/2 flex-col items-center gap-14 text-center text-white">
            <p className="text-heading">Your classes will shine here ✦</p>
            <p className="max-w-620 text-body text-white/80">
              Each subject you teach becomes a region of the sky, and each class or section a star that brightens as it masters its
              modules.
            </p>
            <button
              type="button"
              onClick={() => navigate('/classes')}
              className="mt-6 h-49 rounded-full bg-orange px-24 text-body text-paper shadow-glow hover:bg-flame"
            >
              Go to Classes
            </button>
          </div>
        )}
      </div>
    </>
  )
}
