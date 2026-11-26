import type { ButtonHTMLAttributes, ReactNode } from 'react'

/**
 * Page title row: display-font heading on the left, actions on the right.
 * The title sits exactly where "Your Space" does on Home (top 63, left 389 of
 * the frame with the sidebar open), so titles don't jump between pages.
 */
export function PageHeader({
  title,
  actions,
  tone = 'dark',
  className = '',
}: {
  title: string
  actions?: ReactNode
  tone?: 'dark' | 'light'
  /** e.g. to cancel a page wrapper's negative margin, keeping the title in place */
  className?: string
}) {
  return (
    <header className={`flex h-150 items-start justify-between pt-63 ${className}`}>
      <h1
        className={`ml-10 font-display text-display leading-none font-normal whitespace-nowrap ${
          tone === 'light' ? 'text-white' : 'text-ink'
        }`}
      >
        {title}
      </h1>
      {actions && <div className="flex items-center gap-10">{actions}</div>}
    </header>
  )
}

/** Orange bold section label, with an optional grey count. */
export function SectionLabel({
  children,
  count,
  indent = 'ml-28',
}: {
  children: ReactNode
  count?: number
  /** Left indent class (default ml-28 = 28 px). */
  indent?: string
}) {
  return (
    <h2 className={`${indent} text-body leading-[1.2] font-bold text-orange`}>
      {children}
      {count !== undefined && <span className="ml-14 font-normal text-muted">({count})</span>}
    </h2>
  )
}

/** Round icon-only button wrapping a Figma icon asset. */
export function IconButton({
  icon,
  label,
  size = 48,
  className = '',
  ...rest
}: { icon: string; label: string; size?: 44 | 48 | 49 } & ButtonHTMLAttributes<HTMLButtonElement>) {
  const sizeClass = size === 44 ? 'size-44' : size === 49 ? 'size-49' : 'size-48'
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={`flex shrink-0 items-center justify-center rounded-full transition-[filter,transform] hover:brightness-90 active:scale-95 ${sizeClass} ${className}`}
      {...rest}
    >
      <img src={icon} alt="" className={sizeClass} />
    </button>
  )
}

/** Outlined text button (Select / See All). */
export function OutlineButton({ children, className = '', ...rest }: ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      className={`h-49 rounded-control border border-muted px-20 text-heading leading-[1.2] whitespace-nowrap text-ink transition-colors hover:bg-chip/60 ${className}`}
      {...rest}
    >
      {children}
    </button>
  )
}

/** Filled orange pill button (Enroll / Start / Practice). */
export function PillButton({ children, className = '', ...rest }: ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      className={`h-35 min-w-85 rounded-full bg-orange px-17 text-body leading-[1.2] text-paper transition-colors hover:bg-flame ${className}`}
      {...rest}
    >
      {children}
    </button>
  )
}

const LEVEL_COLORS = {
  Beginner: 'bg-gold',
  Intermediate: 'bg-pink',
  Advanced: 'bg-indigo',
} as const

export type Level = keyof typeof LEVEL_COLORS

/** Small level tag (Beginner / Intermediate / Advanced). */
export function LevelTag({ level }: { level: Level }) {
  return (
    <span
      className={`inline-flex h-19 items-center rounded-full px-7 text-tiny leading-[1.2] text-paper ${LEVEL_COLORS[level]}`}
    >
      {level}
    </span>
  )
}

/** Thin rounded progress bar (white track, periwinkle fill). */
export function ProgressBar({ value, max, track = 'bg-white' }: { value: number; max: number; track?: string }) {
  return (
    <div
      role="progressbar"
      aria-valuenow={value}
      aria-valuemin={0}
      aria-valuemax={max}
      className={`h-10 w-full overflow-hidden rounded-full ${track}`}
    >
      <div className="h-full rounded-full bg-periwinkle" style={{ width: `${(value / max) * 100}%` }} />
    </div>
  )
}

/** Muted placeholder while data loads. */
export function LoadingState({ label = 'Loading…', tone = 'dark' }: { label?: string; tone?: 'dark' | 'light' }) {
  return (
    <p aria-busy="true" className={`py-24 text-body ${tone === 'light' ? 'text-white/80' : 'text-muted'}`}>
      {label}
    </p>
  )
}

/** Inline error with a retry action. */
export function ErrorState({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  return (
    <div role="alert" className="flex items-center gap-16 py-24 text-body text-flame">
      <span>{error instanceof Error ? error.message : 'Could not load data.'}</span>
      {onRetry && (
        <button type="button" onClick={onRetry} className="text-orange underline-offset-4 hover:underline">
          Try again
        </button>
      )}
    </div>
  )
}

/** Friendly empty state with optional actions. */
export function EmptyState({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col items-start gap-14 rounded-card border border-dashed border-muted px-28 py-32">
      <p className="text-heading leading-[1.2] text-ink">{title}</p>
      {children}
    </div>
  )
}

