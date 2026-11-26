import { RotateCcw } from 'lucide-react'

/**
 * Shown only on phones and small tablets held upright (portrait, ≤ 900 px wide),
 * where the 16:9 layout can't fit. Sizes are in px on purpose: the UI's rem
 * scale is tuned for landscape and is tiny here.
 */
export function RotateNotice() {
  return (
    <div
      role="alert"
      className="fixed inset-0 z-[1000] hidden flex-col items-center justify-center gap-[16px] bg-night p-[32px] text-center text-white narrow-portrait:flex"
    >
      <RotateCcw className="size-[48px] text-gold" aria-hidden />
      <p className="font-display text-[28px] leading-tight">Turn your device sideways</p>
      <p className="max-w-[320px] text-[16px] leading-normal text-white/80">
        Risse is made for landscape screens. Rotate your phone or tablet to keep exploring.
      </p>
    </div>
  )
}
