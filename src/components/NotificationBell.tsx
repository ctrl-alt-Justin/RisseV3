import { useCallback, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import bellIcon from '../assets/figma/icon-bell.svg'
import { useDueTests } from '../data/recall'
import { IconButton } from './ui'
import { useDismiss } from './useDismiss'

/**
 * Your Space bell: a count badge for stars with a Recall or Application test
 * ready to take, and a dropdown listing them. Picking one opens that test.
 */
export function NotificationBell({
  modules,
  className = '',
}: {
  /** The student's star modules (one per completed module). */
  modules: { id: string; title: string }[] | undefined
  className?: string
}) {
  const navigate = useNavigate()
  const due = useDueTests(modules)
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const close = useCallback(() => setOpen(false), [])
  useDismiss(ref, open, close)

  const items = due.data ?? []
  const count = items.length
  const label = count ? `Notifications, ${count} test${count === 1 ? '' : 's'} ready` : 'Notifications'

  return (
    <div ref={ref} className={className}>
      <IconButton
        icon={bellIcon}
        label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      />
      {count > 0 && (
        <span
          aria-hidden
          className="pointer-events-none absolute -top-2 -right-2 flex h-22 min-w-22 items-center justify-center rounded-full bg-flame px-6 text-tiny leading-none font-bold text-paper ring-2 ring-night"
        >
          {count > 99 ? '99+' : count}
        </span>
      )}

      {open && (
        <div
          role="menu"
          aria-label="Notifications"
          className="absolute top-full right-0 z-40 mt-10 w-360 overflow-hidden rounded-control bg-paper py-8 shadow-card motion-safe:animate-[recall-pop_150ms_ease-out]"
        >
          <p className="px-20 pt-4 pb-8 text-caption leading-[1.2] font-bold text-orange">Notifications</p>
          {due.isPending ? (
            <p className="px-20 py-10 text-caption text-subtle">Checking your stars…</p>
          ) : due.error ? (
            <p className="px-20 py-10 text-caption text-flame">Couldn’t check your tests.</p>
          ) : count === 0 ? (
            <p className="px-20 py-10 text-caption leading-[1.3] text-subtle">
              You’re all caught up. New Recall and Application tests will show up here.
            </p>
          ) : (
            <ul className="max-h-360 overflow-y-auto">
              {items.map((t) => (
                <li key={t.moduleId}>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      close()
                      navigate(`/practice/${t.moduleId}/${t.stage}`)
                    }}
                    className="flex w-full items-start gap-12 px-20 py-12 text-left transition-colors hover:bg-chip/50"
                  >
                    <span
                      aria-hidden
                      className={`mt-6 size-10 shrink-0 rounded-full ${t.stage === 'recall' ? 'bg-pink' : 'bg-periwinkle'}`}
                    />
                    <span className="min-w-0">
                      <span className="block text-body leading-[1.3] text-ink">
                        {t.label} is ready for <span className="font-bold">{t.moduleTitle}</span>
                      </span>
                      <span className="mt-4 block text-caption leading-[1.2] text-subtle">
                        {t.questionCount} question{t.questionCount === 1 ? '' : 's'} · Tap to start
                      </span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  )
}
