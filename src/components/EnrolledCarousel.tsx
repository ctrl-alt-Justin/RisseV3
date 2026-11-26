import { ChevronLeft, ChevronRight, MoreVertical } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useUnenroll } from '../data/learn'
import type { Enrollment, Module } from '../lib/database.types'
import { ProgressBar } from './ui'
import { moduleDetailQuery } from '../data/learn'
import { usePrefetch } from '../lib/usePrefetch'

const PER_PAGE = 4 // one row of up to 4 cards

type Item = { module: Module; enrollment: Enrollment }

function CardMenu({ module, onDark }: { module: Module; onDark: boolean }) {
  const navigate = useNavigate()
  const unenroll = useUnenroll()
  const [open, setOpen] = useState(false)

  const leave = () => {
    setOpen(false)
    const ok = window.confirm(
      `Unenroll from “${module.title}”?\n\nYour completed lessons, progress and this module’s star in Your Space will be reset.`,
    )
    if (ok) unenroll.mutate(module.id)
  }

  return (
    <div className="absolute top-25 right-8 z-10">
      <button
        type="button"
        aria-label={`Options for ${module.title}`}
        aria-haspopup="menu"
        aria-expanded={open}
        disabled={unenroll.isPending}
        onClick={() => setOpen((o) => !o)}
        className={`flex size-40 items-center justify-center rounded-full transition-colors ${
          onDark ? 'text-paper hover:bg-white/15' : 'text-ink hover:bg-black/10'
        }`}
      >
        <MoreVertical className="size-22" />
      </button>
      {open && (
        <>
          <button
            type="button"
            tabIndex={-1}
            aria-label="Close menu"
            className="fixed inset-0 z-10 cursor-default"
            onClick={() => setOpen(false)}
          />
          <div
            role="menu"
            onKeyDown={(e) => e.key === 'Escape' && setOpen(false)}
            className="absolute top-44 right-0 z-20 w-220 rounded-control bg-paper p-8 shadow-card"
          >
            <button
              type="button"
              role="menuitem"
              autoFocus
              onClick={() => navigate(`/modules/${module.id}`)}
              className="w-full rounded-thumb px-12 py-10 text-left text-body text-ink hover:bg-chip/60 focus-visible:bg-chip/60 focus-visible:outline-none"
            >
              View module
            </button>
            <button
              type="button"
              role="menuitem"
              onClick={leave}
              className="w-full rounded-thumb px-12 py-10 text-left text-body text-flame hover:bg-flame/10 focus-visible:bg-flame/10 focus-visible:outline-none"
            >
              Unenroll
            </button>
          </div>
        </>
      )}
      {unenroll.error && (
        <p role="alert" className="absolute top-44 right-0 w-260 rounded-thumb bg-paper p-8 text-caption text-flame shadow-card">
          {unenroll.error.message}
        </p>
      )}
    </div>
  )
}

function EnrolledCard({ module, enrollment }: Item) {
  const advanced = module.level === 'Advanced'
  const prefetch = usePrefetch()
  return (
    <div
      className={`group relative h-162 rounded-card border-3 border-orange transition-[box-shadow,transform] focus-within:shadow-glow hover:-translate-y-2 hover:shadow-glow ${
        advanced ? 'bg-indigo' : 'bg-gold'
      }`}
    >
      {/* Whole card opens the module; the menu sits above this link. */}
      <Link
        to={`/modules/${module.id}`}
        {...prefetch(() => moduleDetailQuery(module.id))}
        aria-label={module.title}
        className="absolute inset-0 rounded-card focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange"
      />
      <div className="pointer-events-none px-24 pt-32 pr-56">
        <p
          title={module.title}
          className={`truncate text-[2.2rem] leading-[1.2] font-bold ${advanced ? 'text-paper' : 'text-ink'}`}
        >
          {module.title}
        </p>
        <p className="mt-10 truncate text-caption leading-[1.2] text-paper">
          {module.level}
          {module.topic && ` • ${module.topic}`}
        </p>
      </div>
      <div className="pointer-events-none absolute right-24 bottom-28 left-24 flex items-center">
        <div className="mr-16 flex-1">
          <ProgressBar value={enrollment.completed_steps} max={Math.max(module.step_count, 1)} />
        </div>
        <span className="text-body leading-[1.2] text-periwinkle">
          {enrollment.completed_steps}/{module.step_count}
        </span>
      </div>
      <CardMenu module={module} onDark={advanced} />
    </div>
  )
}

/** Enrolled modules: one row of up to 4 cards; more slide in as pages behind a white fade. */
export function EnrolledCarousel({ items }: { items: Item[] }) {
  const scroller = useRef<HTMLDivElement>(null)
  const [page, setPage] = useState(0)
  const pages: Item[][] = []
  for (let i = 0; i < items.length; i += PER_PAGE) pages.push(items.slice(i, i + PER_PAGE))
  const lastPage = pages.length - 1
  const current = Math.min(page, Math.max(lastPage, 0))

  const go = (p: number) => {
    const el = scroller.current
    if (!el) return
    el.scrollTo({ left: p * el.clientWidth, behavior: 'smooth' })
  }

  // Keep the visible page in range when cards are removed (e.g. after unenrolling).
  useEffect(() => {
    if (page > lastPage && lastPage >= 0) go(lastPage)
  }, [page, lastPage])

  return (
    <div className="relative">
      <div
        ref={scroller}
        onScroll={(e) => {
          const el = e.currentTarget
          setPage(Math.round(el.scrollLeft / Math.max(el.clientWidth, 1)))
        }}
        className="-my-10 flex snap-x snap-mandatory overflow-x-auto overscroll-x-contain py-10 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {pages.map((cards, i) => (
          <div
            key={i}
            aria-label={`Enrolled modules, page ${i + 1} of ${pages.length}`}
            className="grid w-full shrink-0 snap-start grid-cols-4 gap-x-24"
          >
            {cards.map((c) => (
              <EnrolledCard key={c.module.id} module={c.module} enrollment={c.enrollment} />
            ))}
          </div>
        ))}
      </div>

      {/* Fades + arrows on whichever side has more cards */}
      {current < lastPage && (
        <>
          <div className="pointer-events-none absolute inset-y-0 right-0 w-160 bg-linear-to-l from-paper from-10% to-transparent" />
          <button
            type="button"
            aria-label="Next enrolled modules"
            onClick={() => go(current + 1)}
            className="absolute top-1/2 right-8 flex size-49 -translate-y-1/2 items-center justify-center rounded-full bg-white text-ink shadow-card transition-transform hover:scale-110"
          >
            <ChevronRight className="size-26" />
          </button>
        </>
      )}
      {current > 0 && (
        <>
          <div className="pointer-events-none absolute inset-y-0 left-0 w-160 bg-linear-to-r from-paper from-10% to-transparent" />
          <button
            type="button"
            aria-label="Previous enrolled modules"
            onClick={() => go(current - 1)}
            className="absolute top-1/2 left-8 flex size-49 -translate-y-1/2 items-center justify-center rounded-full bg-white text-ink shadow-card transition-transform hover:scale-110"
          >
            <ChevronLeft className="size-26" />
          </button>
        </>
      )}

      {pages.length > 1 && (
        <div className="mt-14 flex justify-center gap-8" role="tablist" aria-label="Enrolled pages">
          {pages.map((_, i) => (
            <button
              key={i}
              type="button"
              role="tab"
              aria-selected={i === current}
              aria-label={`Page ${i + 1}`}
              onClick={() => go(i)}
              className={`h-8 rounded-full transition-all ${i === current ? 'w-28 bg-orange' : 'w-8 bg-muted/60 hover:bg-muted'}`}
            />
          ))}
        </div>
      )}
    </div>
  )
}
