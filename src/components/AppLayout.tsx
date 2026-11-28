import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useProfile } from '../data/queries'
import { prefetchPages } from '../lazyPages'
import { SIDEBAR_MOTION } from './motion'
import {
  RisseTransitionContext,
  computeRadialMetrics,
  resolveReturnTarget,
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
  const location = useLocation()
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem(STORAGE_KEY) === 'collapsed')
  const split = useOptionalScribbySplit()
  const isSplit = split?.mode === 'split'
  const effectiveCollapsed = collapsed || isSplit

  const shellRef = useRef<HTMLDivElement>(null)
  const inFlightRef = useRef(false)
  const selfNavigatingRef = useRef(false)
  const lastOriginRef = useRef<{ cx: number; cy: number } | null>(null)
  const returnPathRef = useRef<string | null>(null)
  const timersRef = useRef<number[]>([])
  const rafsRef = useRef<number[]>([])
  const [overlay, setOverlay] = useState<RadialOverlayState>(IDLE_OVERLAY)

  const clearScheduled = useCallback(() => {
    for (const id of timersRef.current) window.clearTimeout(id)
    for (const id of rafsRef.current) window.cancelAnimationFrame(id)
    timersRef.current = []
    rafsRef.current = []
  }, [])

  useEffect(() => {
    const onPopState = () => {
      if (!selfNavigatingRef.current && inFlightRef.current) {
        clearScheduled()
        setOverlay(IDLE_OVERLAY)
        inFlightRef.current = false
      }
    }
    window.addEventListener('popstate', onPopState)
    return () => {
      window.removeEventListener('popstate', onPopState)
      clearScheduled()
    }
  }, [clearScheduled])

  const openAskRisse = useCallback(
    (originEl?: HTMLElement | null, navState?: RisseNavState) => {
      if (inFlightRef.current) return

      const currentPath = `${location.pathname}${location.search}`
      returnPathRef.current = currentPath

      const reducedMotion =
        typeof window !== 'undefined' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches

      const shell = shellRef.current
      if (shell) {
        const shellRect = shell.getBoundingClientRect()
        const originRect = originEl?.getBoundingClientRect() ?? null
        const { cx, cy, maxRadius } = computeRadialMetrics(shellRect, originRect)
        lastOriginRef.current = { cx, cy }

        if (reducedMotion) {
          selfNavigatingRef.current = true
          navigate('/ask', { state: { ...navState, fromMascot: false } })
          const clearNavFlag = window.requestAnimationFrame(() => {
            selfNavigatingRef.current = false
          })
          rafsRef.current.push(clearNavFlag)
          return
        }

        inFlightRef.current = true
        clearScheduled()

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
          selfNavigatingRef.current = true
          navigate('/ask', { state: { ...navState, fromMascot: true } })
          const clearNavFlag = window.requestAnimationFrame(() => {
            selfNavigatingRef.current = false
          })
          rafsRef.current.push(clearNavFlag)
        }, 340)

        const fadeTimer = window.setTimeout(() => {
          setOverlay((prev) => (prev.phase === 'idle' ? prev : { ...prev, phase: 'fading' }))
        }, 460)

        const doneTimer = window.setTimeout(() => {
          setOverlay(IDLE_OVERLAY)
          inFlightRef.current = false
        }, 630)

        timersRef.current.push(navTimer, fadeTimer, doneTimer)
        return
      }

      navigate('/ask', { state: { ...navState, fromMascot: !reducedMotion } })
    },
    [clearScheduled, location.pathname, location.search, navigate],
  )

  const closeAskRisse = useCallback(
    (fallbackPath = '/') => {
      if (inFlightRef.current) return

      const reducedMotion =
        typeof window !== 'undefined' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches
      const target = resolveReturnTarget(returnPathRef.current, window.history.length, fallbackPath)

      const performReturn = () => {
        selfNavigatingRef.current = true
        if (target.type === 'back') {
          navigate(-1)
        } else {
          navigate(target.path)
        }
        const clearNavFlag = window.requestAnimationFrame(() => {
          selfNavigatingRef.current = false
        })
        rafsRef.current.push(clearNavFlag)
      }

      const shell = shellRef.current
      if (reducedMotion || !shell) {
        performReturn()
        return
      }

      inFlightRef.current = true
      clearScheduled()

      const initialRect = shell.getBoundingClientRect()
      const storedOrigin = lastOriginRef.current
      const initialMetrics = storedOrigin
        ? {
            cx: Math.max(0, Math.min(initialRect.width, storedOrigin.cx)),
            cy: Math.max(0, Math.min(initialRect.height, storedOrigin.cy)),
            maxRadius:
              Math.ceil(
                Math.hypot(
                  Math.max(storedOrigin.cx, initialRect.width - storedOrigin.cx),
                  Math.max(storedOrigin.cy, initialRect.height - storedOrigin.cy),
                ),
              ) + 8,
          }
        : computeRadialMetrics(initialRect, null)

      setOverlay({
        phase: 'covering',
        cx: initialMetrics.cx,
        cy: initialMetrics.cy,
        radius: initialMetrics.maxRadius,
        expanded: false,
      })

      const coverRaf = window.requestAnimationFrame(() => {
        setOverlay((prev) => (prev.phase === 'covering' ? { ...prev, expanded: true } : prev))
      })
      rafsRef.current.push(coverRaf)

      const navTimer = window.setTimeout(() => {
        performReturn()

        const paintRaf1 = window.requestAnimationFrame(() => {
          const paintRaf2 = window.requestAnimationFrame(() => {
            const liveShell = shellRef.current
            if (!liveShell) {
              setOverlay(IDLE_OVERLAY)
              inFlightRef.current = false
              return
            }

            const liveShellRect = liveShell.getBoundingClientRect()
            const liveMascot = liveShell.querySelector<HTMLElement>('[data-risse-mascot]')
            const liveMascotRect = liveMascot?.getBoundingClientRect() ?? null
            const hasLiveRect = Boolean(
              liveMascotRect && liveMascotRect.width > 0 && liveMascotRect.height > 0,
            )

            let targetMetrics = computeRadialMetrics(liveShellRect, hasLiveRect ? liveMascotRect : null)
            if (!hasLiveRect && lastOriginRef.current) {
              const cx = Math.max(0, Math.min(liveShellRect.width, lastOriginRef.current.cx))
              const cy = Math.max(0, Math.min(liveShellRect.height, lastOriginRef.current.cy))
              const maxRadius =
                Math.ceil(
                  Math.hypot(
                    Math.max(cx, liveShellRect.width - cx),
                    Math.max(cy, liveShellRect.height - cy),
                  ),
                ) + 8
              targetMetrics = { cx, cy, maxRadius }
            }

            setOverlay({
              phase: 'recentering',
              cx: targetMetrics.cx,
              cy: targetMetrics.cy,
              radius: targetMetrics.maxRadius,
              expanded: true,
            })

            const shrinkRaf = window.requestAnimationFrame(() => {
              setOverlay((prev) =>
                prev.phase === 'recentering'
                  ? { ...prev, phase: 'shrinking', expanded: false }
                  : prev,
              )

              const doneTimer = window.setTimeout(() => {
                setOverlay(IDLE_OVERLAY)
                inFlightRef.current = false
              }, 440)
              timersRef.current.push(doneTimer)
            })
            rafsRef.current.push(shrinkRaf)
          })
          rafsRef.current.push(paintRaf2)
        })
        rafsRef.current.push(paintRaf1)
      }, 130)

      timersRef.current.push(navTimer)
    },
    [clearScheduled, navigate],
  )

  const transitionCtx = useMemo(
    () => ({
      openAskRisse,
      closeAskRisse,
      isTransitioning: overlay.phase !== 'idle',
    }),
    [openAskRisse, closeAskRisse, overlay.phase],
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
