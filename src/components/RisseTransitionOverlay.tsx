import type { RadialOverlayState } from './risseTransition'

export function RisseTransitionOverlay({ state }: { state: RadialOverlayState }) {
  if (state.phase === 'idle') return null

  const clipPath = state.expanded
    ? `circle(${state.radius}px at ${state.cx}px ${state.cy}px)`
    : `circle(0px at ${state.cx}px ${state.cy}px)`

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-30 bg-paper will-change-[clip-path,opacity]"
      style={{
        clipPath,
        opacity: state.phase === 'fading' ? 0 : 1,
        transition:
          'clip-path 440ms cubic-bezier(0.22, 1, 0.36, 1), opacity 160ms ease-out',
      }}
    />
  )
}
