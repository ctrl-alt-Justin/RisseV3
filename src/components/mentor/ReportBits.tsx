import type { ReactNode } from 'react'

/*
 * Small building blocks for mentor reports. Scores are one measure on a
 * 0–100% scale, so every bar uses a single hue (periwinkle) on a chip track;
 * values are always printed in ink beside the bar, never in the bar's color.
 */

export const pct = (x: number | null | undefined) => (x === null || x === undefined ? '—' : `${Math.round(x * 100)}%`)

/** "45s", "3m 20s", "1h 05m"; "—" for no data. Mentor-only study timer values. */
export function duration(seconds: number | null | undefined) {
  if (seconds === null || seconds === undefined) return '—'
  const s = Math.round(seconds)
  if (s < 60) return `${s}s`
  const m = Math.floor(s / 60)
  if (m < 60) return s % 60 ? `${m}m ${s % 60}s` : `${m}m`
  return `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, '0')}m`
}

/** A headline number with its label. */
export function StatTile({ value, label, hint }: { value: ReactNode; label: string; hint?: string }) {
  return (
    <div className="flex min-w-0 flex-col justify-between rounded-card border border-chip bg-white px-24 py-20">
      <p className="text-caption leading-[1.2] text-subtle">{label}</p>
      <p className="mt-10 text-[3.2rem] leading-none font-bold text-ink tabular-nums">{value}</p>
      {hint && <p className="mt-8 truncate text-tiny leading-[1.2] text-muted">{hint}</p>}
    </div>
  )
}

/**
 * Horizontal 0–1 bar with its value printed beside it. `null` = no data yet
 * (empty track, "—"). `title` doubles as the hover tooltip.
 */
export function ScoreBar({
  value,
  label,
  title,
  width = 'w-140',
}: {
  value: number | null
  /** Overrides the printed value (e.g. "3/4"). */
  label?: string
  title?: string
  width?: string
}) {
  return (
    <div className="flex items-center gap-10" title={title}>
      <div
        role="img"
        aria-label={title ?? pct(value)}
        className={`h-10 shrink-0 overflow-hidden rounded-full bg-chip ${width}`}
      >
        {value !== null && (
          <div className="h-full rounded-full bg-periwinkle" style={{ width: `${Math.max(value * 100, value > 0 ? 4 : 0)}%` }} />
        )}
      </div>
      <span className={`text-caption whitespace-nowrap tabular-nums ${value === null ? 'text-muted' : 'text-ink'}`}>
        {label ?? pct(value)}
      </span>
    </div>
  )
}
