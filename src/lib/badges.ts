/*
 * Badge artwork ("Sample Badges"). Each badge family comes in six tiers:
 *   1 dark (not earned yet) · 2 hologram · 3 bronze · 4 silver · 5 rose · 6 gold
 * Catalog badges map onto a family; others fall back to `badges.image_url` or a placeholder.
 */
const art = import.meta.glob<string>('../assets/badges/*.webp', { eager: true, import: 'default' })

export type BadgeFamily = 'logic-core' | 'motion-builder' | 'sensor-scout'
export type BadgeTier = 1 | 2 | 3 | 4 | 5 | 6

/** Tier shown for a badge the student hasn't earned yet, and once they have. */
export const LOCKED_TIER: BadgeTier = 1
export const EARNED_TIER: BadgeTier = 2

const FAMILY_BY_BADGE: Record<string, BadgeFamily> = {
  'sensor-scout': 'sensor-scout',
  'motion-builder': 'motion-builder',
  'robotics-explorer': 'motion-builder',
  'behavior-programmer': 'logic-core',
}

export function badgeFamilyArt(family: BadgeFamily, tier: BadgeTier): string {
  return art[`../assets/badges/${family}-${tier}.webp`]
}

/** Local art for a badge id at a tier, or null when the badge has no family. */
export function badgeArt(badgeId: string, tier: BadgeTier = EARNED_TIER): string | null {
  const family = FAMILY_BY_BADGE[badgeId]
  return family ? badgeFamilyArt(family, tier) : null
}
