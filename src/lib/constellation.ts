import type { ModuleRelation } from './database.types'

type Node = { id: string; x: number; y: number }

/** How far a saved star may move (fraction of the area's height) when the sky re-settles. */
const MAX_SHIFT = 0.06

function hash(s: string, seed: number) {
  let h = seed
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 2654435761)
  return ((h >>> 0) % 10000) / 10000
}

/**
 * Deterministic force layout for a constellation. Linked stars pull together,
 * prerequisites sit left of the modules that need them, and lone stars spread
 * out without leaving the area. Returns positions as fractions (0–1) of the area,
 * whose width is `aspect` × its height.
 *
 * With `start`, stars begin from their saved spots (fractions of the area) and
 * only settle gently, so an existing sky shifts a little to make room for new
 * stars instead of being rebuilt. New stars start beside the stars they link to.
 *
 * `radius` (fractions of the area's height) is the room each star needs — its
 * orb plus space for its label. A last pass pushes apart any stars closer than
 * their radii allow, so a star that grew makes room for itself.
 */
export function layoutConstellation(
  ids: string[],
  links: Pick<ModuleRelation, 'module_id' | 'other_id' | 'kind'>[],
  aspect: number,
  start?: Map<string, { x: number; y: number }>,
  radius?: Map<string, number>,
): Map<string, { x: number; y: number }> {
  const ASPECT = aspect
  const seeded = (id: string) => {
    const p = start?.get(id)
    return p ? { x: p.x * ASPECT, y: p.y } : null
  }
  const nodes: Node[] = ids.map((id) => {
    const p = seeded(id)
    if (p) return { id, ...p }
    const near = links
      .filter((l) => l.module_id === id || l.other_id === id)
      .map((l) => seeded(l.module_id === id ? l.other_id : l.module_id))
      .filter((q): q is { x: number; y: number } => q !== null)
    if (near.length)
      return {
        id,
        x: near.reduce((a, q) => a + q.x, 0) / near.length + (hash(id, 7) - 0.5) * 0.3,
        y: near.reduce((a, q) => a + q.y, 0) / near.length + (hash(id, 13) - 0.5) * 0.3,
      }
    return { id, x: 0.15 + hash(id, 7) * (ASPECT - 0.3), y: 0.15 + hash(id, 13) * 0.7 }
  })
  const gentle = !!start && start.size > 0
  const index = new Map(nodes.map((n, i) => [n.id, i]))
  const edges = links.flatMap((l) => {
    const a = index.get(l.other_id) // prerequisite (or one end of a related link)
    const b = index.get(l.module_id)
    return a === undefined || b === undefined ? [] : [{ a, b, kind: l.kind }]
  })
  const k = Math.sqrt(ASPECT / Math.max(nodes.length, 1)) * 0.45
  let temp = gentle ? 0.04 : 0.12

  for (let iter = 0; iter < (gentle ? 100 : 320); iter++) {
    const fx = new Array(nodes.length).fill(0)
    const fy = new Array(nodes.length).fill(0)
    for (let i = 0; i < nodes.length; i++)
      for (let j = i + 1; j < nodes.length; j++) {
        let dx = nodes[i].x - nodes[j].x
        let dy = nodes[i].y - nodes[j].y
        let d = Math.hypot(dx, dy)
        if (d < 1e-4) {
          dx = hash(nodes[i].id + iter, 3) - 0.5
          dy = hash(nodes[j].id + iter, 5) - 0.5
          d = Math.hypot(dx, dy) || 1e-4
        }
        if (d > k * 2.5) continue // only nearby stars push each other apart
        const f = (k * k) / d
        fx[i] += (dx / d) * f
        fy[i] += (dy / d) * f
        fx[j] -= (dx / d) * f
        fy[j] -= (dy / d) * f
      }
    for (const { a, b, kind } of edges) {
      const dx = nodes[b].x - nodes[a].x
      const dy = nodes[b].y - nodes[a].y
      const d = Math.hypot(dx, dy) || 1e-4
      const f = (d * d) / k
      fx[a] += (dx / d) * f
      fy[a] += (dy / d) * f
      fx[b] -= (dx / d) * f
      fy[b] -= (dy / d) * f
      // Prerequisites sit to the left of the modules that need them.
      if (kind === 'prerequisite' && dx < k * 0.8) {
        fx[a] -= 0.12
        fx[b] += 0.12
      }
    }
    for (let i = 0; i < nodes.length; i++) {
      // Gentle pull to the centre keeps lone stars on the map.
      fx[i] += (ASPECT / 2 - nodes[i].x) * 0.1
      fy[i] += (0.5 - nodes[i].y) * 0.25
      const d = Math.hypot(fx[i], fy[i]) || 1
      const step = Math.min(d, temp)
      nodes[i].x = Math.min(ASPECT - 0.1, Math.max(0.1, nodes[i].x + (fx[i] / d) * step))
      nodes[i].y = Math.min(0.86, Math.max(0.12, nodes[i].y + (fy[i] / d) * step))
      // Saved stars only nudge aside (at most MAX_SHIFT from their spot); new stars move freely.
      const home = seeded(nodes[i].id)
      if (home) {
        const sx = nodes[i].x - home.x
        const sy = nodes[i].y - home.y
        const shift = Math.hypot(sx, sy)
        if (shift > MAX_SHIFT) {
          nodes[i].x = home.x + (sx / shift) * MAX_SHIFT
          nodes[i].y = home.y + (sy / shift) * MAX_SHIFT
        }
      }
    }
    temp = Math.max(0.004, temp * 0.985)
  }

  // Make room: no two stars closer than the sum of their radii.
  if (radius)
    for (let pass = 0; pass < 80; pass++) {
      let moved = false
      for (let i = 0; i < nodes.length; i++)
        for (let j = i + 1; j < nodes.length; j++) {
          const need = (radius.get(nodes[i].id) ?? 0) + (radius.get(nodes[j].id) ?? 0)
          let dx = nodes[j].x - nodes[i].x
          let dy = nodes[j].y - nodes[i].y
          let d = Math.hypot(dx, dy)
          if (d >= need) continue
          if (d < 1e-4) {
            dx = hash(nodes[i].id, 3) - 0.5
            dy = hash(nodes[j].id, 5) - 0.5
            d = Math.hypot(dx, dy) || 1e-4
          }
          const push = (need - d) / 2 + 1e-3
          nodes[i].x = Math.min(ASPECT - 0.05, Math.max(0.05, nodes[i].x - (dx / d) * push))
          nodes[i].y = Math.min(0.92, Math.max(0.08, nodes[i].y - (dy / d) * push))
          nodes[j].x = Math.min(ASPECT - 0.05, Math.max(0.05, nodes[j].x + (dx / d) * push))
          nodes[j].y = Math.min(0.92, Math.max(0.08, nodes[j].y + (dy / d) * push))
          moved = true
        }
      if (!moved) break
    }
  return new Map(nodes.map((n) => [n.id, { x: n.x / ASPECT, y: n.y }]))
}


/** Do any two stars (centres in px) sit closer than their radii (px) allow? */
export function crowded(centers: Map<string, { x: number; y: number }>, radius: Map<string, number>, slack = 0.9) {
  const list = [...centers]
  for (let i = 0; i < list.length; i++)
    for (let j = i + 1; j < list.length; j++) {
      const [a, pa] = list[i]
      const [b, pb] = list[j]
      if (Math.hypot(pa.x - pb.x, pa.y - pb.y) < ((radius.get(a) ?? 0) + (radius.get(b) ?? 0)) * slack) return true
    }
  return false
}
