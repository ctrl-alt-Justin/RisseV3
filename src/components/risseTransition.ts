import { createContext, useContext } from 'react'

export type RisseNavState = Record<string, unknown>

export interface RadialOverlayState {
  phase: 'idle' | 'expanding' | 'fading'
  cx: number
  cy: number
  radius: number
  expanded: boolean
}

export interface RectLike {
  left: number
  top: number
  width: number
  height: number
}

export function computeRadialMetrics(
  shellRect: RectLike,
  originRect?: RectLike | null,
): { cx: number; cy: number; maxRadius: number } {
  const cx = originRect
    ? originRect.left - shellRect.left + originRect.width / 2
    : Math.max(0, shellRect.width - 66)
  const cy = originRect
    ? originRect.top - shellRect.top + originRect.height / 2
    : Math.max(0, shellRect.height - 66)

  const dx = Math.max(cx, shellRect.width - cx)
  const dy = Math.max(cy, shellRect.height - cy)
  const maxRadius = Math.ceil(Math.hypot(dx, dy)) + 8

  return { cx, cy, maxRadius }
}

export interface RisseTransitionContextValue {
  openAskRisse: (originEl?: HTMLElement | null, navState?: RisseNavState) => void
  isTransitioning: boolean
}

export const RisseTransitionContext = createContext<RisseTransitionContextValue | null>(null)

export function useRisseTransition(): RisseTransitionContextValue {
  const ctx = useContext(RisseTransitionContext)
  if (ctx) return ctx
  return {
    openAskRisse: () => {
      if (typeof window !== 'undefined') {
        window.location.assign('/ask')
      }
    },
    isTransitioning: false,
  }
}
