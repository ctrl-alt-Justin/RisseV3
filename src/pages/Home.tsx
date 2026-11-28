import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import bg from '../assets/bg.webp'
import accountIcon from '../assets/figma/icon-account.svg'
import searchIcon from '../assets/figma/icon-search.svg'
import mascot from '../assets/figma/mascot.webp'
import { SIDEBAR_MOTION } from '../components/motion'
import { NotificationBell } from '../components/NotificationBell'
import { RecallPopup } from '../components/RecallPopup'
import { useRisseTransition } from '../components/risseTransition'
import { StarArt } from '../components/StarArt'
import { IconButton } from '../components/ui'
import { useLayout } from '../components/useLayout'
import { useSaveStarPositions, useStarLinks, useStars, type EarnedStar } from '../data/learn'
import { useMasteredCount, useStarScores } from '../data/recall'
import { useProjects } from '../data/queries'
import { crowded, layoutConstellation } from '../lib/constellation'
import { BASE_SIZE, starLook, type StarLook } from '../lib/mastery'
import { starVariant, type StarColor, type StarVariant } from '../lib/stars'

/*
 * Each completed module becomes one star. Its look comes from the star's
 * progression ladder (see lib/mastery.ts):
 *   untested       → white, just under the base size (WHITE_SIZE)
 *   Recall tier    → colour: Perfect pink · Pass yellow · Fail indigo
 *   Application    → size:   Perfect 2× · Pass 1.5× · Fail 1× the base star
 *
 * The sky maps itself: stars are joined by the links mentors set between
 * modules (solid for a prerequisite, broken for related) and stars with no
 * links shine on their own. Each star keeps its saved spot. When a new star
 * arrives, or a star grows enough to crowd its neighbours, the sky settles once
 * inside AREA (1920×1080 frame px, clear of the title, stats and Risse) — giving
 * bigger stars more room — and the new spots are saved.
 *
 * Clicking a star opens its progress card (RECALL_1).
 */
const AREA = { x: 480, y: 210, w: 1080, h: 640 }
type Concept = {
  id: string
  name: string
  /** Top-left of the orb, design px. */
  x: number
  y: number
  size: number
  labelY: number
  color: StarColor | 'white'
  variant: StarVariant
  look: StarLook
}

/** Room a star needs around its centre (frame px): its orb plus space for the label. */
const roomFor = (size: number) => size / 2 + 48

const toConcept = (s: EarnedStar, cx: number, cy: number, look: StarLook): Concept => {
  const size = look.size
  return {
    id: s.module_id,
    name: s.module?.title ?? 'Completed module',
    x: cx - size / 2,
    y: cy - size / 2,
    size,
    labelY: cy + size / 2 + 34,
    color: look.color,
    variant: starVariant(s.module_id),
    look,
  }
}

const rem = (px: number) => `${px / 10}rem`

function ConceptStar({
  concept,
  visible,
  selected,
  onSelect,
}: {
  concept: Concept
  visible: boolean
  selected: boolean
  onSelect: () => void
}) {
  const size = concept.size
  const centerX = concept.x + size / 2
  const fade = `transition-opacity duration-300 ${visible ? 'opacity-100' : 'pointer-events-none opacity-0'}`
  return (
    <>
      <button
        type="button"
        data-star
        onClick={onSelect}
        aria-label={concept.name}
        aria-pressed={selected}
        aria-hidden={!visible}
        tabIndex={visible ? 0 : -1}
        className={`absolute rounded-full transition-[transform,opacity] duration-300 hover:scale-115 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white ${
          selected ? 'scale-115' : ''
        } ${visible ? 'opacity-100' : 'pointer-events-none opacity-0'}`}
        style={{ left: rem(concept.x), top: rem(concept.y), width: rem(size), height: rem(size) }}
      >
        <StarArt color={concept.color} variant={concept.variant} />
      </button>
      <span
        className={`pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 text-body leading-[1.2] whitespace-nowrap text-white ${fade}`}
        style={{ left: rem(centerX), top: rem(concept.labelY) }}
      >
        {concept.name}
      </span>
    </>
  )
}

export function Home() {
  const { collapsed } = useLayout()
  const navigate = useNavigate()
  const { openAskRisse, isTransitioning } = useRisseTransition()
  const [params, setParams] = useSearchParams()
  const query = params.get('q') ?? ''
  const setQuery = (value: string) => setParams(value ? { q: value } : {}, { replace: true })

  const stars = useStars()
  const projects = useProjects()
  const starIds = useMemo(() => stars.data?.map((s) => s.module_id), [stars.data])
  const starModules = useMemo(() => stars.data?.map((s) => ({ id: s.module_id, title: s.module?.title ?? 'This module' })), [stars.data])
  const links = useStarLinks(starIds)
  const scores = useStarScores(starIds)
  const looks = useMemo(
    () => new Map((starIds ?? []).map((id) => [id, starLook(scores.data?.get(id) ?? { recall: null, application: null })])),
    [starIds, scores.data],
  )
  const savePositions = useSaveStarPositions()
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const closePopup = useCallback(() => setSelectedId(null), [])

  // Saved spots, or — after a new star, or a star that grew into its neighbours — a re-settled sky to save.
  const { centers, arranged } = useMemo(() => {
    const list = stars.data ?? []
    const saved = new Map(list.map((s) => [s.module_id, { x: s.x, y: s.y }]))
    if (!links.data || !scores.data) return { centers: saved, arranged: false }
    const roomPx = new Map(list.map((s) => [s.module_id, roomFor(looks.get(s.module_id)?.size ?? BASE_SIZE)]))
    const placed = list.filter((s) => s.placed)
    const savedPlaced = new Map(placed.map((s) => [s.module_id, saved.get(s.module_id)!]))
    if (placed.length === list.length && !crowded(savedPlaced, roomPx)) return { centers: saved, arranged: false }
    const start = new Map(placed.map((s) => [s.module_id, { x: (s.x - AREA.x) / AREA.w, y: (s.y - AREA.y) / AREA.h }]))
    const ids = list.map((s) => s.module_id).sort()
    const radius = new Map([...roomPx].map(([id, r]) => [id, r / AREA.h]))
    const pos = layoutConstellation(ids, links.data, AREA.w / AREA.h, start, radius)
    return {
      centers: new Map([...pos].map(([id, p]) => [id, { x: AREA.x + p.x * AREA.w, y: AREA.y + p.y * AREA.h }])),
      arranged: true,
    }
  }, [stars.data, links.data, scores.data, looks])

  const saved = useRef<string | null>(null)
  useEffect(() => {
    if (!arranged) return
    const key = [...centers.keys()].map((id) => `${id}:${looks.get(id)?.size}`).join()
    if (saved.current === key) return // once per new arrangement
    saved.current = key
    savePositions.mutate([...centers].map(([module_id, c]) => ({ module_id, x: c.x, y: c.y })))
  }, [arranged, centers, looks, savePositions])
  const concepts = useMemo(
    () =>
      (stars.data ?? []).map((s) => {
        const c = centers.get(s.module_id) ?? { x: s.x, y: s.y }
        return toConcept(s, c.x, c.y, looks.get(s.module_id) ?? starLook({ recall: null, application: null }))
      }),
    [stars.data, centers, looks],
  )
  const showcaseCount = projects.data?.filter((p) => p.featured).length
  // Reaching Mastery (after Retention), not earning the star.
  const mastered = useMasteredCount(starIds)
  const masteredCount = mastered.data

  const q = query.trim().toLowerCase()
  const matches = (c: Concept) => q === '' || c.name.toLowerCase().includes(q)
  const matchCount = concepts.filter(matches).length

  return (
    <>
      {/* Background */}
      <div className="pointer-events-none fixed inset-0 -z-10 bg-night">
        <img src={bg} alt="" className="size-full object-cover" />
      </div>

      <div className="absolute inset-0 overflow-hidden">
        {/* Constellation: a 1920×1080 design frame centred on screen (shifts with the sidebar) */}
        <div
          className={`absolute top-1/2 left-1/2 h-1080 w-1920 transition-transform ${SIDEBAR_MOTION}`}
          style={{ transform: `translate(-50%, -50%) translateX(${collapsed ? rem(-113) : '0rem'})` }}
        >
          {/* Constellation lines: mentor-set links between modules */}
          <svg
            viewBox="0 0 1920 1080"
            className={`pointer-events-none absolute inset-0 size-full transition-opacity duration-300 ${q ? 'opacity-15' : 'opacity-100'}`}
            aria-hidden
          >
            {(links.data ?? []).map((l) => {
              const a = centers.get(l.other_id)
              const b = centers.get(l.module_id)
              if (!a || !b) return null
              const len = Math.hypot(b.x - a.x, b.y - a.y) || 1
              const ux = (b.x - a.x) / len
              const uy = (b.y - a.y) / len
              // Stop each line just outside its star's orb (stars differ in size).
              const padA = (looks.get(l.other_id)?.size ?? BASE_SIZE) * 0.6
              const padB = (looks.get(l.module_id)?.size ?? BASE_SIZE) * 0.6
              return (
                <line
                  key={`${l.module_id}-${l.other_id}`}
                  x1={a.x + ux * padA}
                  y1={a.y + uy * padA}
                  x2={b.x - ux * padB}
                  y2={b.y - uy * padB}
                  stroke="#ffffff"
                  strokeOpacity={0.45}
                  strokeWidth={3}
                  strokeLinecap="round"
                  strokeDasharray={l.kind === 'related' ? '10 12' : undefined}
                />
              )
            })}
          </svg>
          {concepts.map((c) => (
            <ConceptStar
              key={c.id}
              concept={c}
              visible={matches(c)}
              selected={selectedId === c.id}
              onSelect={() => setSelectedId((cur) => (cur === c.id ? null : c.id))}
            />
          ))}
        </div>

        {stars.error && (
          <p role="alert" className="absolute top-1/2 left-1/2 -translate-1/2 rounded-control bg-night/70 px-24 py-14 text-body text-white">
            Couldn’t load your stars.{' '}
            <button type="button" onClick={() => stars.refetch()} className="text-gold underline-offset-4 hover:underline">
              Try again
            </button>
          </p>
        )}
        {stars.data?.length === 0 && (
          <div className="absolute top-1/2 left-1/2 flex -translate-1/2 flex-col items-center gap-14 text-center text-white">
            <p className="text-heading">Your sky is waiting for its first star ✦</p>
            <p className="max-w-600 text-body text-white/80">
              Every module you complete lights up a star here — and it stays with you.
            </p>
            <button
              type="button"
              onClick={() => navigate('/modules')}
              className="mt-6 h-49 rounded-full bg-orange px-24 text-body text-paper shadow-glow hover:bg-flame"
            >
              Explore modules
            </button>
          </div>
        )}

        {(() => {
          const sel = concepts.find((c) => c.id === selectedId)
          return sel ? (
            <RecallPopup
              key={sel.id}
              moduleId={sel.id}
              name={sel.name}
              onClose={closePopup}
            />
          ) : null
        })()}

        {/* Title */}
        <h1
          className={`absolute top-88 left-389 font-display text-display leading-none font-normal whitespace-nowrap text-white transition-transform ${SIDEBAR_MOTION}`}
          style={{ transform: `translate(${collapsed ? rem(-199) : '0rem'}, -50%)` }}
        >
          Your Space
        </h1>

        {/* Search (filters the constellation) + header icons */}
        <div className="absolute top-63 right-204 w-406">
          <label className="flex h-49 cursor-text items-center rounded-full bg-periwinkle/70 px-24 transition-shadow focus-within:bg-periwinkle/85 focus-within:ring-2 focus-within:ring-white/70">
            <span className="sr-only">Search concepts</span>
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Escape') setQuery('')
              }}
              placeholder="Search concepts, topics, and projects…"
              className="h-full min-w-0 flex-1 cursor-text bg-transparent text-[1.554rem] leading-[1.2] text-paper caret-white outline-none placeholder:text-paper/90"
            />
            {query ? (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label="Clear search"
                className="ml-8 flex size-27 shrink-0 items-center justify-center rounded-full text-nav leading-none text-paper hover:bg-white/20"
              >
                ×
              </button>
            ) : (
              <img src={searchIcon} alt="" className="ml-12 h-23 w-27 shrink-0" />
            )}
          </label>
          {q && concepts.length > 0 && matchCount === 0 && (
            <p role="status" className="mt-10 text-center text-caption text-white">
              No concepts match “{query.trim()}”
            </p>
          )}
        </div>
        <NotificationBell modules={starModules} className="absolute top-64 right-140" />
        <IconButton
          icon={accountIcon}
          label="Your profile"
          onClick={() => navigate('/profile')}
          className="absolute top-64 right-82"
        />

        {/* Stats */}
        <dl className="absolute top-190 right-92 flex flex-col items-end text-right text-white">
          <dt className="text-body leading-[1.2]">
            Project
            <br />
            Showcase
          </dt>
          <dd className="mt-12 mr-7 text-stat leading-[1.2] font-bold">{showcaseCount ?? '–'}</dd>
          <dt className="mt-14 text-body leading-[1.2]">
            Mastered
            <br />
            Concepts
          </dt>
          <dd className="mt-12 mr-7 text-stat leading-[1.2] font-bold">{masteredCount ?? '–'}</dd>
        </dl>

        {/* Risse guide → Ask Risse (LOGS_0) */}
        <button
          type="button"
          data-risse-mascot
          aria-label="Ask Risse"
          title="Ask Risse"
          disabled={isTransitioning}
          onClick={(e) => openAskRisse(e.currentTarget)}
          className="group absolute right-69 bottom-24 size-122 rounded-full focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
        >
          <img
            src={mascot}
            alt=""
            className="size-full transition-[transform,filter] duration-200 ease-out group-hover:scale-110 group-hover:drop-shadow-[0_0.8rem_1.2rem_rgb(0_0_0/0.35)] group-focus-visible:scale-110"
          />
        </button>
      </div>
    </>
  )
}
