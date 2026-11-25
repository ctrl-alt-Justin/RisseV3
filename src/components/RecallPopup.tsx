import { useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { useModuleProgress } from '../data/recall'

/**
 * RECALL_1 — the card that pops up when a star in Your Space is clicked:
 * the concept, the cards due in its current ladder stage (Recall → Application
 * → Retention → Mastery), and Practice. Closes on Escape or a click elsewhere
 * (except on another star, which swaps it).
 */
export function RecallPopup({
  moduleId,
  name,
  onClose,
}: {
  moduleId: string
  name: string
  onClose: () => void
}) {
  const navigate = useNavigate()
  const progress = useModuleProgress(moduleId)
  const ref = useRef<HTMLDivElement>(null)
  const current = progress.data?.current
  const cards = current?.questions.length
  const anyStage = progress.data?.stages.some((s) => s.available)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    const onDown = (e: PointerEvent) => {
      const t = e.target as HTMLElement
      if (!ref.current?.contains(t) && !t.closest('[data-star]')) onClose()
    }
    window.addEventListener('keydown', onKey)
    window.addEventListener('pointerdown', onDown)
    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('pointerdown', onDown)
    }
  }, [onClose])

  return (
    <div
      ref={ref}
      role="dialog"
      aria-label={`${name} progress`}
      className="absolute right-86 bottom-187 z-10 w-275 rounded-[2.3rem] bg-[#fcfcfc] px-28 pt-27 pb-28 shadow-[0_0_2.4rem_rgb(0_0_0/0.3)] motion-safe:animate-[recall-pop_180ms_ease-out]"
    >
      {/* Stacked cards preview */}
      <div className="relative h-156" aria-hidden>
        <div className="absolute top-0 right-16 left-15 h-30 rounded-t-[1.2rem] bg-indigo" />
        <div className="absolute top-11 right-7 left-7 h-30 rounded-t-[1.2rem] bg-periwinkle" />
        <div className="absolute inset-x-0 top-21 bottom-0 rounded-[1.3rem] bg-muted" />
      </div>

      <h2 className="mt-30 truncate text-body leading-[1.2] font-bold text-ink" title={name}>
        {name}
      </h2>
      <p className="mt-6 text-[1.5rem] leading-[1.2] text-orange" aria-live="polite">
        {progress.isPending
          ? 'Checking your cards…'
          : progress.error
            ? 'Couldn’t load your progress'
            : current
              ? `${cards} ${current.label} ${cards === 1 ? 'Card' : 'Cards'} Due`
              : anyStage
                ? 'All tests taken ✦'
                : 'No questions yet'}
      </p>

      {current && (
        <button
          type="button"
          autoFocus
          onClick={() => navigate(`/practice/${moduleId}/${current.stage}`)}
          className="mt-26 h-33 min-w-121 rounded-full bg-orange px-20 text-body leading-none text-paper transition-colors hover:bg-flame"
        >
          Practice
        </button>
      )}
    </div>
  )
}
