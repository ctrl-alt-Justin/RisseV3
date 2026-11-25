import type { ModuleLevel } from './database.types'

/*
 * Concept star artwork ("Stars_Concepts"): three colours × four looks.
 * Each image is square with the glowing orb in the middle 56% and halo/rings around it.
 */
const art = import.meta.glob<string>('../assets/stars/*.webp', { eager: true, import: 'default' })

export type StarColor = 'yellow' | 'pink' | 'blue'
export type StarVariant = 1 | 2 | 3 | 4

/** Same colours as the level tags: Beginner gold, Intermediate pink, Advanced indigo. */
export const STAR_COLOR: Record<ModuleLevel, StarColor> = {
  Beginner: 'yellow',
  Intermediate: 'pink',
  Advanced: 'blue',
}

/** Orb diameter as a fraction of the image's side. */
export const ORB_FRACTION = 0.56

export function starArt(color: StarColor, variant: StarVariant): string {
  return art[`../assets/stars/${color}-${variant}.webp`]
}

/** A stable look for a module, so its star never changes between visits. */
export function starVariant(id: string): StarVariant {
  let h = 0
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) | 0
  return ((Math.abs(h) % 4) + 1) as StarVariant
}
