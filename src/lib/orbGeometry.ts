import { useEffect, useRef, useState } from 'react'

/** Lesson orb size in design px (Figma MODULES_2). */
export const ORB = 60

/** Track a box's pixel size (for drawing lines between fractional positions). */
export function useBoxSize<T extends HTMLElement>() {
  const ref = useRef<T>(null)
  const [size, setSize] = useState({ w: 1, h: 1 })
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const ro = new ResizeObserver(([e]) => setSize({ w: e.contentRect.width, h: e.contentRect.height }))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  return [ref, size] as const
}

/** px per design unit (1 design px = 0.1rem). */
export const unitPx = () => parseFloat(getComputedStyle(document.documentElement).fontSize) / 10
