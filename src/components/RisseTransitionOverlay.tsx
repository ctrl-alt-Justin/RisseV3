import type { RadialOverlayState } from './risseTransition'

export function RisseTransitionOverlay({ state }: { state: RadialOverlayState }) {
  if (state.phase === 'idle') return null

  let clipPath = `circle(${state.radius}px at ${state.cx}px ${state.cy}px)`
  let opacity = 1
  let transition = 'none'

  switch (state.phase) {
    case 'expanding':
      clipPath = state.expanded
        ? `circle(${state.radius}px at ${state.cx}px ${state.cy}px)`
        : `circle(0px at ${state.cx}px ${state.cy}px)`
      transition = 'clip-path 440ms cubic-bezier(0.22, 1, 0.36, 1)'
      break
    case 'fading':
      opacity = 0
      transition = 'opacity 160ms ease-out'
      break
    case 'covering':
      opacity = state.expanded ? 1 : 0
      transition = 'opacity 120ms ease-out'
      break
    case 'recentering':
      opacity = 1
      transition = 'none'
      break
    case 'shrinking':
      clipPath = `circle(0px at ${state.cx}px ${state.cy}px)`
      opacity = 1
      transition = 'clip-path 420ms cubic-bezier(0.22, 1, 0.36, 1)'
      break
  }

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-30 bg-paper will-change-[clip-path,opacity]"
      style={{ clipPath, opacity, transition }}
    />
  )
}
