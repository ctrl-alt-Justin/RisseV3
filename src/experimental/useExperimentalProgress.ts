import { useCallback, useState } from 'react'
import {
  createEmptyExperimentalProgress,
  type ExperimentalProgressState,
} from './types.ts'

function progressStorageKey(userId: string, lessonId: string): string {
  return `risse.exp.progress.${userId}.${lessonId}`
}

function loadProgress(key: string): ExperimentalProgressState {
  const fallback = createEmptyExperimentalProgress()
  if (typeof window === 'undefined') return fallback
  try {
    const raw = window.localStorage.getItem(key)
    if (!raw) return fallback
    const parsed = JSON.parse(raw) as Partial<ExperimentalProgressState> | null
    if (!parsed || typeof parsed !== 'object') return fallback
    return {
      started: Boolean(parsed.started),
      revealedClues: Array.isArray(parsed.revealedClues)
        ? parsed.revealedClues.filter((v): v is string => typeof v === 'string')
        : [],
      classifications:
        parsed.classifications && typeof parsed.classifications === 'object'
          ? Object.fromEntries(
              Object.entries(parsed.classifications).filter(
                (entry): entry is [string, string] =>
                  typeof entry[0] === 'string' && typeof entry[1] === 'string',
              ),
            )
          : {},
      solved: Boolean(parsed.solved),
      inspectedHotspots: Array.isArray(parsed.inspectedHotspots)
        ? parsed.inspectedHotspots.filter((v): v is string => typeof v === 'string')
        : [],
      revealedSections: Array.isArray(parsed.revealedSections)
        ? parsed.revealedSections.filter((v): v is string => typeof v === 'string')
        : [],
    }
  } catch {
    return fallback
  }
}

function saveProgress(key: string, next: ExperimentalProgressState): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(key, JSON.stringify(next))
  } catch {
    // Ignore storage restrictions cleanly.
  }
}

function uniqueAppend(list: string[], value: string): string[] {
  return list.includes(value) ? list : [...list, value]
}

export function useExperimentalProgress(userId: string, lessonId: string) {
  const key = progressStorageKey(userId, lessonId)
  const [entry, setEntry] = useState<{ key: string; state: ExperimentalProgressState }>(() => ({
    key,
    state: loadProgress(key),
  }))

  const progress = entry.key === key ? entry.state : loadProgress(key)

  const update = useCallback(
    (updater: (prev: ExperimentalProgressState) => ExperimentalProgressState) => {
      setEntry((prev) => {
        const current = prev.key === key ? prev.state : loadProgress(key)
        const next = updater(current)
        saveProgress(key, next)
        return { key, state: next }
      })
    },
    [key],
  )

  const markStarted = useCallback(() => {
    update((prev) => (prev.started ? prev : { ...prev, started: true }))
  }, [update])

  const revealClue = useCallback(
    (clueId: string) => {
      update((prev) => ({
        ...prev,
        started: true,
        revealedClues: uniqueAppend(prev.revealedClues, clueId),
      }))
    },
    [update],
  )

  const setClassification = useCallback(
    (itemId: string, choice: string) => {
      update((prev) => ({
        ...prev,
        classifications: { ...prev.classifications, [itemId]: choice },
      }))
    },
    [update],
  )

  const markSolved = useCallback(() => {
    update((prev) => ({ ...prev, started: true, solved: true }))
  }, [update])

  const inspectHotspot = useCallback(
    (hotspotId: string) => {
      update((prev) => ({
        ...prev,
        inspectedHotspots: uniqueAppend(prev.inspectedHotspots, hotspotId),
      }))
    },
    [update],
  )

  const revealSection = useCallback(
    (sectionId: string) => {
      update((prev) => ({
        ...prev,
        revealedSections: uniqueAppend(prev.revealedSections, sectionId),
      }))
    },
    [update],
  )

  const revealAllSections = useCallback(
    (sectionIds: string[]) => {
      update((prev) => ({
        ...prev,
        revealedSections: Array.from(new Set([...prev.revealedSections, ...sectionIds])),
      }))
    },
    [update],
  )

  const resetProgress = useCallback(() => {
    const empty = createEmptyExperimentalProgress()
    setEntry({ key, state: empty })
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.removeItem(key)
      } catch {
        // Ignore
      }
    }
  }, [key])

  return {
    progress,
    markStarted,
    revealClue,
    setClassification,
    markSolved,
    inspectHotspot,
    revealSection,
    revealAllSections,
    resetProgress,
  }
}
