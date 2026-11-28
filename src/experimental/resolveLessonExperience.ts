import { parseRichDocToExperience } from './parseRichDocToExperience.ts'
import type { LessonExperience, RichDoc } from './types.ts'

export const LOCAL_EXPERIENCE_CONFIG_PREFIX = 'risse.exp.config.'
export const EXPERIENCE_CONFIG_EVENT = 'risse-exp-config-change'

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

function dispatchExperienceChange(lessonId: string): void {
  if (typeof window === 'undefined') return
  try {
    window.dispatchEvent(new CustomEvent(EXPERIENCE_CONFIG_EVENT, { detail: { lessonId } }))
  } catch {
    // Ignore in restricted environments.
  }
}

export function getLocalExperienceConfig(lessonId: string): LessonExperience | null {
  if (typeof globalThis === 'undefined' || !('localStorage' in globalThis)) return null
  try {
    const raw = globalThis.localStorage.getItem(`${LOCAL_EXPERIENCE_CONFIG_PREFIX}${lessonId}`)
    if (!raw) return null
    const parsed: unknown = JSON.parse(raw)
    return isValidExperience(parsed) ? parsed : null
  } catch {
    return null
  }
}

export function saveLocalExperienceConfig(lessonId: string, config: LessonExperience): void {
  if (typeof globalThis === 'undefined' || !('localStorage' in globalThis)) return
  try {
    globalThis.localStorage.setItem(
      `${LOCAL_EXPERIENCE_CONFIG_PREFIX}${lessonId}`,
      JSON.stringify(config),
    )
    dispatchExperienceChange(lessonId)
  } catch {
    // Ignore storage quota / privacy mode restrictions cleanly.
  }
}

export function clearLocalExperienceConfig(lessonId: string): void {
  if (typeof globalThis === 'undefined' || !('localStorage' in globalThis)) return
  try {
    globalThis.localStorage.removeItem(`${LOCAL_EXPERIENCE_CONFIG_PREFIX}${lessonId}`)
    dispatchExperienceChange(lessonId)
  } catch {
    // Ignore storage restrictions cleanly.
  }
}

export function hasLocalExperienceConfig(lessonId: string): boolean {
  return Boolean(getLocalExperienceConfig(lessonId))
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
