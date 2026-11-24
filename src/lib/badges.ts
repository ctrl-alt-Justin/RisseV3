import motionBuilder from '../assets/figma/badge-motion-builder.webp'
import roboticsExplorer from '../assets/figma/badge-robotics-explorer.webp'

/** Local artwork for catalog badges; others fall back to `badges.image_url` or a placeholder. */
export const BADGE_ART: Record<string, string> = {
  'motion-builder': motionBuilder,
  'robotics-explorer': roboticsExplorer,
}
