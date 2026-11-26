import { useEffect, useRef } from 'react'

/** No input for this long and the student counts as away (time stops). */
const IDLE_MS = 2 * 60 * 1000
const TICK_MS = 1000

/**
 * Silent study timer: calls `onTick(ms)` once a second while the page is
 * visible and the student has been active (mouse, keys, scroll, touch) in the
 * last 2 minutes. Nothing is rendered; the time is for mentors only.
 */
export function useActiveTicker(onTick: (ms: number) => void, enabled = true) {
  const tick = useRef(onTick)
  tick.current = onTick

  useEffect(() => {
    if (!enabled) return
    let lastActive = Date.now()
    const mark = () => {
      lastActive = Date.now()
    }
    const events = ['pointermove', 'pointerdown', 'keydown', 'wheel', 'scroll', 'touchstart'] as const
    for (const e of events) window.addEventListener(e, mark, { passive: true, capture: true })
    document.addEventListener('visibilitychange', mark)

    const id = window.setInterval(() => {
      if (document.visibilityState === 'visible' && Date.now() - lastActive < IDLE_MS) tick.current(TICK_MS)
    }, TICK_MS)

    return () => {
      window.clearInterval(id)
      for (const e of events) window.removeEventListener(e, mark, { capture: true })
      document.removeEventListener('visibilitychange', mark)
    }
  }, [enabled])
}
