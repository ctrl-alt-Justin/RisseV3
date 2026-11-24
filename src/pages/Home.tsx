import { useMemo } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import bg from '../assets/bg.webp'
import accountIcon from '../assets/figma/icon-account.svg'
import bellIcon from '../assets/figma/icon-bell.svg'
import searchIcon from '../assets/figma/icon-search.svg'
import mascot from '../assets/figma/mascot.webp'
import bmsCoreLg from '../assets/figma/star-bms-core-lg.svg'
import bmsCoreSm from '../assets/figma/star-bms-core-sm.svg'
import bmsHaloLg from '../assets/figma/star-bms-halo-lg.svg'
import bmsHaloSm from '../assets/figma/star-bms-halo-sm.svg'
import msCoreSm from '../assets/figma/star-ms-core-sm.svg'
import msHaloSm from '../assets/figma/star-ms-halo-sm.svg'
import rgCoreLg from '../assets/figma/star-rg-core-lg.svg'
import rgCoreSm from '../assets/figma/star-rg-core-sm.svg'
import rgHaloLg from '../assets/figma/star-rg-halo-lg.svg'
import rgHaloSm from '../assets/figma/star-rg-halo-sm.svg'
import { SIDEBAR_MOTION } from '../components/motion'
import { IconButton } from '../components/ui'
import { useLayout } from '../components/useLayout'
import { useStars, type EarnedStar } from '../data/learn'
import { useProjects } from '../data/queries'
import type { ModuleLevel } from '../lib/database.types'

/*
 * Star geometry, in Figma frame coordinates (1920×1080, rem = px / 10).
 * Each glowing star is a "halo" ring plus a bright "core"; their SVGs carry
 * blur padding, so the <img> is outset by the exact percentages Figma exported.
 */
type GlowStar = {
  kind: 'glow'
  size: 47 | 82
  core: string
  halo: string
}
type PlainStar = { kind: 'plain'; image: string }

type Concept = {
  id: string
  name: string
  x: number
  y: number
  labelY: number
  star: GlowStar | PlainStar
}

const SM = { coreOffset: 8.32, coreSize: 30.36, coreInset: '-69.16% -82.34% -95.51% -82.34%', haloInset: '-21.28%' }
const LG = { coreOffset: 14.5, coreSize: 52.93, coreInset: '-39.68% -47.24% -54.8% -47.24%', haloInset: '-12.2%' }

/*
 * Each completed module becomes one star. Its colour follows the module level
 * and big modules (5+ lessons) get the large star. The database stores the
 * star's centre once, when it's earned, so it never moves.
 */
const STAR_BY_LEVEL: Record<ModuleLevel, { sm: GlowStar; lg: GlowStar }> = {
  Beginner: {
    sm: { kind: 'glow', size: 47, core: msCoreSm, halo: msHaloSm },
    lg: { kind: 'glow', size: 82, core: rgCoreLg, halo: rgHaloLg },
  },
  Intermediate: {
    sm: { kind: 'glow', size: 47, core: bmsCoreSm, halo: bmsHaloSm },
    lg: { kind: 'glow', size: 82, core: bmsCoreLg, halo: bmsHaloLg },
  },
  Advanced: {
    sm: { kind: 'glow', size: 47, core: rgCoreSm, halo: rgHaloSm },
    lg: { kind: 'glow', size: 82, core: rgCoreLg, halo: rgHaloLg },
  },
}

const toConcept = (s: EarnedStar): Concept => {
  const level = s.module?.level ?? 'Beginner'
  const star = (s.module?.step_count ?? 0) >= 5 ? STAR_BY_LEVEL[level].lg : STAR_BY_LEVEL[level].sm
  return {
    id: s.module_id,
    name: s.module?.title ?? 'Completed module',
    x: s.x - star.size / 2,
    y: s.y - star.size / 2,
    labelY: s.y + star.size / 2 + 20,
    star,
  }
}

const rem = (px: number) => `${px / 10}rem`

function StarGraphic({ star }: { star: GlowStar | PlainStar }) {
  if (star.kind === 'plain') {
    return (
      <span className="absolute inset-0 mix-blend-plus-lighter">
        <span className="absolute block" style={{ inset: '-68.97%' }}>
          <img src={star.image} alt="" className="block size-full max-w-none" />
        </span>
      </span>
    )
  }
  const g = star.size === 82 ? LG : SM
  return (
    <>
      <span
        className="absolute mix-blend-plus-lighter"
        style={{ left: rem(g.coreOffset), top: rem(g.coreOffset), width: rem(g.coreSize), height: rem(g.coreSize) }}
      >
        <span className="absolute block" style={{ inset: g.coreInset }}>
          <img src={star.core} alt="" className="block size-full max-w-none" />
        </span>
      </span>
      <span className="absolute inset-0 mix-blend-plus-lighter">
        <span className="absolute block" style={{ inset: g.haloInset }}>
          <img src={star.halo} alt="" className="block size-full max-w-none" />
        </span>
      </span>
    </>
  )
}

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
  const size = concept.star.kind === 'plain' ? 29 : concept.star.size
  const centerX = concept.x + size / 2
  const fade = `transition-opacity duration-300 ${visible ? 'opacity-100' : 'pointer-events-none opacity-0'}`
  return (
    <>
      <button
        type="button"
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
        <StarGraphic star={concept.star} />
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
  const [params, setParams] = useSearchParams()
  const query = params.get('q') ?? ''
  const setQuery = (value: string) => setParams(value ? { q: value } : {}, { replace: true })

  const stars = useStars()
  const projects = useProjects()
  const concepts = useMemo(() => (stars.data ?? []).map(toConcept), [stars.data])
  const showcaseCount = projects.data?.filter((p) => p.featured).length
  const masteredCount = stars.data?.length // one star per completed module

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
          {/* Each star links to the nearest star earned before it, so the sky grows without crossings */}
          <svg
            viewBox="0 0 1920 1080"
            className={`pointer-events-none absolute inset-0 size-full transition-opacity duration-300 ${q ? 'opacity-15' : 'opacity-100'}`}
            aria-hidden
          >
            {(stars.data ?? []).map((s, i, all) => {
              if (i === 0) return null
              const prev = all
                .slice(0, i)
                .reduce((best, o) => (Math.hypot(o.x - s.x, o.y - s.y) < Math.hypot(best.x - s.x, best.y - s.y) ? o : best))
              return (
                <line
                  key={s.module_id}
                  x1={prev.x}
                  y1={prev.y}
                  x2={s.x}
                  y2={s.y}
                  stroke="rgba(255,255,255,0.45)"
                  strokeWidth={4}
                  strokeLinecap="round"
                />
              )
            })}
          </svg>
          {concepts.map((c) => (
            <ConceptStar
              key={c.id}
              concept={c}
              visible={matches(c)}
              selected={false}
              onSelect={() => navigate(`/modules/${c.id}`)}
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
        <IconButton icon={bellIcon} label="Notifications" className="absolute top-64 right-140" />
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
          aria-label="Ask Risse"
          title="Ask Risse"
          onClick={() => navigate('/notebooks/ask')}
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
