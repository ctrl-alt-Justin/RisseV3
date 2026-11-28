import { parseRichDocToExperience } from './parseRichDocToExperience.ts'
import type { LessonExperience, RichDoc } from './types.ts'

export const EXPLICIT_EXPERIENCES: Record<string, LessonExperience> = {}

function isValidExperience(value: unknown): value is LessonExperience {
  if (typeof value !== 'object' || value === null) return false
  const record = value as Record<string, unknown>
  if (record.kind === 'compare-classify') {
    return Array.isArray(record.choices) && Array.isArray(record.items) && record.items.length >= 1
  }
  if (record.kind === 'interactive-diagram') {
    return typeof record.imageUrl === 'string' && Array.isArray(record.hotspots) && record.hotspots.length >= 1
  }
  if (record.kind === 'guided-reveal') {
    return Array.isArray(record.sections) && record.sections.length >= 1
  }
  return false
}

export function getLocalExperienceConfig(lessonId: string): LessonExperience | null {
  if (typeof globalThis === 'undefined' || !('localStorage' in globalThis)) return null
  try {
    const raw = globalThis.localStorage.getItem(`risse.exp.config.${lessonId}`)
    if (!raw) return null
    const parsed: unknown = JSON.parse(raw)
    return isValidExperience(parsed) ? parsed : null
  } catch {
    return null
  }
}

export function resolveLessonExperience(
  lesson: { id: string; title: string; content: RichDoc | null },
  options?: {
    explicitRegistry?: Record<string, LessonExperience>
    overrideConfig?: LessonExperience | null
  },
): LessonExperience | null {
  // Tier 1: Explicit curated config or localStorage override
  if (options?.overrideConfig && isValidExperience(options.overrideConfig)) {
    return options.overrideConfig
  }
  const customEntry = options?.explicitRegistry?.[lesson.id] ?? EXPLICIT_EXPERIENCES[lesson.id]
  if (customEntry && isValidExperience(customEntry)) {
    return customEntry
  }
  const localEntry = getLocalExperienceConfig(lesson.id)
  if (localEntry) {
    return localEntry
  }

  // Tier 2: Deterministic subject-agnostic TipTap AST adapter
  const adapted = parseRichDocToExperience(lesson.title, lesson.content)
  if (adapted) return adapted

  // Tier 3: Graceful fallback
  return null
}
