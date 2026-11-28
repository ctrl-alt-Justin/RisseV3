import { ArrowLeftRight } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Outlet, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/context'
import type { ModulePlugin } from '../lib/database.types'
import { mountScribbyDo, type ScribbyDoMountHandle } from '../plugins/scribby-do/mount'
import { ScribbySplitContext, type ScribbyLayoutMode, type ScribbySession, type ScribbySplitContextValue } from './scribbySplit'

function clampRatio(ratio: number) {
  return Math.max(30, Math.min(70, Math.round(ratio * 10) / 10))
}

function ScribbyDoPane({
  session,
  layoutMode,
  onClose,
  onGoToModules,
  onToggleSplit,
}: {
  session: ScribbySession
  layoutMode: 'full' | 'split'
  onClose: () => void
  onGoToModules: () => void
  onToggleSplit: () => void
}) {
  const containerRef = useRef<HTMLDivElement>(null)
  const handleRef = useRef<ScribbyDoMountHandle | null>(null)
  const callbacksRef = useRef({ onClose, onGoToModules, onToggleSplit })

  useEffect(() => {
    callbacksRef.current = { onClose, onGoToModules, onToggleSplit }
  }, [onClose, onGoToModules, onToggleSplit])

  // Only re-mount Vue if the activity/sandbox storageKey changes so live circuits survive mode toggles.
  useEffect(() => {
    const el = containerRef.current
    if (!el) return
    const handle = mountScribbyDo(el, {
      storageKey: session.storageKey,
      moduleTitle: session.moduleTitle,
      mentorGuide: session.mentorGuide,
      lessonId: session.lessonId,
      canAskRisse: session.canAskRisse,
      modulesLabel: session.modulesLabel,
      layoutMode,
      onClose: () => callbacksRef.current.onClose(),
      onGoToModules: () => callbacksRef.current.onGoToModules(),
      onToggleSplit: () => callbacksRef.current.onToggleSplit(),
    })
    handleRef.current = handle
    return () => {
      handleRef.current = null
      handle.unmount()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session.storageKey])

  useEffect(() => {
    handleRef.current?.update({
      moduleTitle: session.moduleTitle,
      mentorGuide: session.mentorGuide,
      lessonId: session.lessonId,
      canAskRisse: session.canAskRisse,
      modulesLabel: session.modulesLabel,
      layoutMode,
    })
  }, [
    session.moduleTitle,
    session.mentorGuide,
    session.lessonId,
    session.canAskRisse,
    session.modulesLabel,
    layoutMode,
  ])

  return <div ref={containerRef} className="relative h-full w-full overflow-hidden" aria-label="Scribby Do simulator" />
}

export function ScribbySplitShell() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [mode, setMode] = useState<ScribbyLayoutMode>('module-only')
  const [session, setSession] = useState<ScribbySession | null>(null)
  const [splitRatio, setSplitRatioState] = useState(50)
  const [scribbySide, setScribbySide] = useState<'left' | 'right'>('right')
  const [dragging, setDragging] = useState(false)
  const shellRef = useRef<HTMLDivElement>(null)

  const setSplitRatio = useCallback((next: number) => {
    setSplitRatioState(clampRatio(next))
  }, [])

  const openSession = useCallback((nextSession: ScribbySession, initialMode: 'split' | 'scribby-only' = 'scribby-only') => {
    setSession(nextSession)
    setMode(initialMode)
  }, [])

  const openSandbox = useCallback(
    (initialMode: 'split' | 'scribby-only' = 'scribby-only', returnPath = '/modules') => {
      if (!user) return
      setSession({
        storageKey: `risse.scribby-do.${user.id}.sandbox`,
        moduleTitle: 'Free Explore Sandbox',
        mentorGuide: '',
        canAskRisse: true,
        returnPath,
        modulesPath: '/modules',
        modulesLabel: 'Modules',
      })
      setMode(initialMode)
    },
    [user],
  )

  const openActivity = useCallback(
    (
      activity: ModulePlugin,
      moduleTitle: string,
      returnPath: string,
      initialMode: 'split' | 'scribby-only' = 'scribby-only',
    ) => {
      if (!user) return
      setSession({
        storageKey: `risse.scribby-do.${user.id}.${activity.id}`,
        moduleTitle,
        mentorGuide: activity.guide,
        lessonId: activity.lesson_id ?? undefined,
        canAskRisse: true,
        returnPath,
        modulesPath: '/modules',
        modulesLabel: 'Modules',
      })
      setMode(initialMode)
    },
    [user],
  )

  const toggleSplit = useCallback(() => {
    setMode((prev) => (prev === 'split' ? 'scribby-only' : 'split'))
  }, [])

  const swapSides = useCallback(() => {
    setScribbySide((prev) => (prev === 'right' ? 'left' : 'right'))
  }, [])

  const closeScribby = useCallback(() => {
    const target = session?.returnPath
    setMode('module-only')
    setSession(null)
    if (target) {
      navigate(target)
    }
  }, [navigate, session?.returnPath])

  const goToModules = useCallback(() => {
    const target = session?.modulesPath ?? '/modules'
    setMode((prev) => (prev === 'scribby-only' ? 'module-only' : prev))
    navigate(target)
  }, [navigate, session?.modulesPath])

  const value = useMemo<ScribbySplitContextValue>(
    () => ({
      mode,
      session,
      splitRatio,
      scribbySide,
      openSession,
      openSandbox,
      openActivity,
      setMode,
      toggleSplit,
      swapSides,
      setSplitRatio,
      closeScribby,
      goToModules,
    }),
    [
      mode,
      session,
      splitRatio,
      scribbySide,
      openSession,
      openSandbox,
      openActivity,
      toggleSplit,
      swapSides,
      setSplitRatio,
      closeScribby,
      goToModules,
    ],
  )

  const startResize = useCallback(
    (event: React.MouseEvent | React.TouchEvent) => {
      event.preventDefault()
      setDragging(true)

      const updateFromClientX = (clientX: number) => {
        const rect = shellRef.current?.getBoundingClientRect()
        if (!rect || rect.width <= 0) return
        const pct = ((clientX - rect.left) / rect.width) * 100
        setSplitRatio(pct)
      }

      const onMouseMove = (e: MouseEvent) => updateFromClientX(e.clientX)
      const onTouchMove = (e: TouchEvent) => {
        if (e.touches[0]) updateFromClientX(e.touches[0].clientX)
      }
      const stop = () => {
        setDragging(false)
        window.removeEventListener('mousemove', onMouseMove)
        window.removeEventListener('mouseup', stop)
        window.removeEventListener('touchmove', onTouchMove)
        window.removeEventListener('touchend', stop)
      }

      window.addEventListener('mousemove', onMouseMove)
      window.addEventListener('mouseup', stop)
      window.addEventListener('touchmove', onTouchMove, { passive: true })
      window.addEventListener('touchend', stop)
    },
    [setSplitRatio],
  )

  const isSplit = Boolean(session && mode === 'split')
  const isFullScribby = Boolean(session && mode === 'scribby-only')
  const appFlex = isSplit ? (scribbySide === 'right' ? splitRatio : 100 - splitRatio) : undefined
  const scribbyFlex = isSplit ? (scribbySide === 'right' ? 100 - splitRatio : splitRatio) : undefined
  const appOrder = isSplit ? (scribbySide === 'right' ? 'order-1' : 'order-3') : ''
  const scribbyOrder = isSplit ? (scribbySide === 'right' ? 'order-3' : 'order-1') : ''

  return (
    <ScribbySplitContext.Provider value={value}>
      <div ref={shellRef} className="relative flex h-full w-full overflow-hidden">
        {/* Risse Application Pane (kept mounted across split <-> scribby-only switches) */}
        <div
          aria-hidden={isFullScribby}
          style={isSplit ? { flex: `${appFlex} 1 0%` } : undefined}
          className={`relative min-w-0 ${appOrder} ${
            isFullScribby
              ? 'pointer-events-none invisible absolute inset-0'
              : isSplit
                ? 'h-full overflow-hidden'
                : 'h-full flex-1'
          } ${dragging ? 'pointer-events-none select-none' : ''}`}
        >
          <Outlet />
        </div>

        {/* Draggable Center Divider + Swap Sides control */}
        {isSplit && (
          <div
            role="separator"
            aria-orientation="vertical"
            aria-label="Resize split view"
            aria-valuemin={30}
            aria-valuemax={70}
            aria-valuenow={Math.round(splitRatio)}
            tabIndex={0}
            onMouseDown={startResize}
            onTouchStart={startResize}
            onKeyDown={(e) => {
              if (e.key === 'ArrowLeft') {
                e.preventDefault()
                setSplitRatio(splitRatio - 3)
              } else if (e.key === 'ArrowRight') {
                e.preventDefault()
                setSplitRatio(splitRatio + 3)
              }
            }}
            className="order-2 relative z-30 flex w-10 shrink-0 cursor-col-resize items-center justify-center bg-chip/90 transition-colors hover:bg-orange/40 focus-visible:bg-orange/50 focus-visible:outline-none"
            title="Drag to resize split panes"
          >
            <div className="h-48 w-3 rounded-full bg-muted" aria-hidden="true" />
            <button
              type="button"
              onMouseDown={(e) => e.stopPropagation()}
              onTouchStart={(e) => e.stopPropagation()}
              onClick={swapSides}
              aria-label="Swap split view sides"
              title="Swap left/right panes"
              className="absolute top-16 left-1/2 z-40 flex size-32 -translate-x-1/2 items-center justify-center rounded-full border border-muted bg-paper text-ink shadow-card transition-colors hover:border-orange hover:bg-gold/15 hover:text-flame focus-visible:outline-2 focus-visible:outline-orange"
            >
              <ArrowLeftRight className="size-15" aria-hidden="true" />
            </button>
          </div>
        )}

        {/* Persistent Scribby Do Pane */}
        {session && mode !== 'module-only' && (
          <div
            style={isSplit ? { flex: `${scribbyFlex} 1 0%` } : undefined}
            className={`${scribbyOrder} ${
              isFullScribby
                ? 'fixed inset-0 z-50'
                : 'relative h-full min-w-0 overflow-hidden'
            } ${dragging ? 'pointer-events-none select-none' : ''}`}
          >
            <ScribbyDoPane
              session={session}
              layoutMode={isSplit ? 'split' : 'full'}
              onClose={closeScribby}
              onGoToModules={goToModules}
              onToggleSplit={toggleSplit}
            />
          </div>
        )}
      </div>
    </ScribbySplitContext.Provider>
  )
}
