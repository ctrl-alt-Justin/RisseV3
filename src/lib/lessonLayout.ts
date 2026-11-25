import type { ModuleLesson } from './database.types'

/* Student lesson map layout: spread the lessons and place labels clear of each other. u = px per design px. */

/** belowFar: staggered lower, so neighbours on the same row don't collide. */
export type LabelSide = 'below' | 'above' | 'belowFar' | 'right' | 'left'
type Box = { x: number; y: number; w: number; h: number }

const LABEL_W = 190 // max label width, design px
const LABEL_LINE = 20 // label line height, design px
const GAP = 10 // orb ↔ label gap, design px
export const STAGGER = 36 // extra drop for 'belowFar', design px

/** Rough label size (design px) for wrapping text at LABEL_W. */
function labelSize(text: string) {
  const width = Math.min(LABEL_W, text.length * 8.4 + 4)
  const lines = Math.max(1, Math.ceil((text.length * 8.4) / LABEL_W))
  return { w: width, h: lines * LABEL_LINE }
}

function overlap(a: Box, b: Box) {
  const x = Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x))
  const y = Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y))
  return x * y
}

/**
 * Where each lesson sits (px) and which side its label goes on.
 * The mentor's map is stretched to fill this box (lesson maps are drawn much
 * wider than this panel), then each label takes the first side — below, above,
 * right, left — that doesn't collide with another label or orb.
 */
export function arrangeLessons(lessons: Pick<ModuleLesson, 'id' | 'title' | 'x' | 'y'>[], w: number, h: number, u: number, ORB: number) {
  const pad = { l: (LABEL_W / 2) * u, r: (LABEL_W / 2) * u, t: 30 * u, b: 70 * u }
  const xs = lessons.map((l) => l.x)
  const ys = lessons.map((l) => l.y)
  const [minX, maxX, minY, maxY] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]
  const fit = (v: number, min: number, max: number, from: number, to: number) =>
    max - min < 0.02 ? (from + to) / 2 : from + ((v - min) / (max - min)) * (to - from)
  const pos = new Map(
    lessons.map((l) => [l.id, { x: fit(l.x, minX, maxX, pad.l, w - pad.r), y: fit(l.y, minY, maxY, pad.t, h - pad.b) }]),
  )

  const orbR = (ORB / 2) * u
  const orbs: Box[] = [...pos.values()].map((p) => ({ x: p.x - orbR, y: p.y - orbR, w: orbR * 2, h: orbR * 2 }))
  const placed: Box[] = []
  const sides = new Map<string, LabelSide>()
  for (const l of lessons) {
    const p = pos.get(l.id)!
    const { w: lw, h: lh } = labelSize(l.title)
    const [bw, bh, g] = [lw * u, lh * u, GAP * u]
    const boxes: Record<LabelSide, Box> = {
      below: { x: p.x - bw / 2, y: p.y + orbR + g, w: bw, h: bh },
      above: { x: p.x - bw / 2, y: p.y - orbR - g - bh, w: bw, h: bh },
      belowFar: { x: p.x - bw / 2, y: p.y + orbR + g + STAGGER * u, w: bw, h: bh },
      right: { x: p.x + orbR + g, y: p.y - bh / 2, w: bw, h: bh },
      left: { x: p.x - orbR - g - bw, y: p.y - bh / 2, w: bw, h: bh },
    }
    const cost = (b: Box) =>
      [...placed, ...orbs].reduce((sum, o) => sum + overlap(b, o), 0) +
      // The part of the label that would fall outside the panel.
      (b.w * b.h - overlap(b, { x: 0, y: 0, w, h }))
    const order: LabelSide[] = ['below', 'above', 'belowFar', 'right', 'left']
    const best = order.find((sd) => cost(boxes[sd]) === 0) ?? order.reduce((a, b) => (cost(boxes[b]) < cost(boxes[a]) ? b : a))
    sides.set(l.id, best)
    placed.push(boxes[best])
  }
  return { pos, sides }
}

