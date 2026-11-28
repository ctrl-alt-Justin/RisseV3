import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Outlet, useNavigate } from 'react-router-dom'
import { useProfile } from '../data/queries'
import { prefetchPages } from '../lazyPages'
import { SIDEBAR_MOTION } from './motion'
import {
  RisseTransitionContext,
  computeRadialMetrics,
  type RadialOverlayState,
  type RisseNavState,
} from './risseTransition'
import { RisseTransitionOverlay } from './RisseTransitionOverlay'
import { useOptionalScribbySplit } from './scribbySplit'
import { Sidebar } from './Sidebar'
import type { LayoutContext } from './useLayout'

const STORAGE_KEY = 'risse.sidebar'

const IDLE_OVERLAY: RadialOverlayState = {
  phase: 'idle',
  cx: 0,
  cy: 0,
  radius: 0,
  expanded: false,
}

export function AppLayout() {
  const navigate = useNavigate()
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem(STORAGE_KEY) === 'collapsed')
  const split = useOptionalScribbySplit()
  const isSplit = split?.mode === 'split'
  const effectiveCollapsed = collapsed || isSplit

  const shellRef = useRef<HTMLDivElement>(null)
  const inFlightRef = useRef(false)
  const timersRef = useRef<number[]>([])
  const rafsRef = useRef<number[]>([])
  const [overlay, setOverlay] = useState<RadialOverlayState>(IDLE_OVERLAY)

  const clearScheduled = useCallback(() => {
    for (const id of timersRef.current) window.clearTimeout(id)
    for (const id of rafsRef.current) window.cancelAnimationFrame(id)
    timersRef.current = []
    rafsRef.current = []
  }, [])

  useEffect(() => () => clearScheduled(), [clearScheduled])

  const openAskRisse = useCallback(
    (originEl?: HTMLElement | null, navState?: RisseNavState) => {
      if (inFlightRef.current) return

      const reducedMotion =
        typeof window !== 'undefined' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches

      if (reducedMotion) {
        navigate('/ask', { state: { ...navState, fromMascot: false } })
        return
      }

      const shell = shellRef.current
      if (!shell) {
        navigate('/ask', { state: { ...navState, fromMascot: true } })
        return
      }

      inFlightRef.current = true
      clearScheduled()

      const shellRect = shell.getBoundingClientRect()
      const originRect = originEl?.getBoundingClientRect() ?? null
      const { cx, cy, maxRadius } = computeRadialMetrics(shellRect, originRect)

      if (originEl && typeof originEl.animate === 'function') {
        try {
          originEl.animate(
            [
              { transform: 'scale(1)' },
              { transform: 'scale(0.92)', offset: 0.4 },
              { transform: 'scale(1.08)', offset: 0.8 },
              { transform: 'scale(1)' },
            ],
            { duration: 220, easing: 'ease-out' },
          )
        } catch {
          // Ignore Web Animations API issues cleanly.
        }
      }

      setOverlay({
        phase: 'expanding',
        cx,
        cy,
        radius: maxRadius,
        expanded: false,
      })

      const raf1 = window.requestAnimationFrame(() => {
        const raf2 = window.requestAnimationFrame(() => {
          setOverlay((prev) => (prev.phase === 'idle' ? prev : { ...prev, expanded: true }))
        })
        rafsRef.current.push(raf2)
      })
      rafsRef.current.push(raf1)

      const navTimer = window.setTimeout(() => {
        navigate('/ask', { state: { ...navState, fromMascot: true } })
      }, 340)

      const fadeTimer = window.setTimeout(() => {
        setOverlay((prev) => (prev.phase === 'idle' ? prev : { ...prev, phase: 'fading' }))
      }, 460)

      const doneTimer = window.setTimeout(() => {
        setOverlay(IDLE_OVERLAY)
        inFlightRef.current = false
      }, 630)

      timersRef.current.push(navTimer, fadeTimer, doneTimer)
    },
    [clearScheduled, navigate],
  )

  const transitionCtx = useMemo(
    () => ({
      openAskRisse,
      isTransitioning: overlay.phase !== 'idle',
    }),
    [openAskRisse, overlay.phase],
  )

  // Once we know who's signed in, quietly download the pages they're likely to open.
  const role = useProfile().data?.role
  useEffect(() => {
    if (role) prefetchPages(role)
  }, [role])

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, collapsed ? 'collapsed' : 'expanded')
  }, [collapsed])

  return (
    <RisseTransitionContext.Provider value={transitionCtx}>
      <div ref={shellRef} className="relative isolate h-full w-full overflow-hidden">
        <Sidebar collapsed={effectiveCollapsed} onToggle={() => setCollapsed((c) => !c)} />
        <RisseTransitionOverlay state={overlay} />
        <main
          className={`relative z-10 h-full overflow-y-auto transition-[padding] ${SIDEBAR_MOTION} ${
            isSplit ? 'overflow-x-auto pr-20 pl-115' : effectiveCollapsed ? 'pr-66 pl-180' : 'pr-66 pl-379'
          }`}
        >
          <Outlet context={{ collapsed: effectiveCollapsed } satisfies LayoutContext} />
        </main>
      </div>
    </RisseTransitionContext.Provider>
  )
}
