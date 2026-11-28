export interface RichDoc {
  type: 'doc'
  content?: unknown[]
}

export interface TipTapMark {
  type: string
  attrs?: Record<string, unknown>
}

export interface TipTapNode {
  type: string
  text?: string
  attrs?: Record<string, unknown>
  content?: TipTapNode[]
  marks?: TipTapMark[]
}

export interface CompareClassifyClue {
  id: string
  text: string
}

export interface CompareClassifyItem {
  id: string
  mysteryLabel: string
  revealedTitle: string
  imageUrl?: string
  clues: CompareClassifyClue[]
  correctChoice: string
  hint: string
}

export interface CompareClassifyExperience {
  kind: 'compare-classify'
  title: string
  introText: string
  mascotHook: string
  choices: string[]
  items: CompareClassifyItem[]
  takeawayTitle: string
  takeawayText: string
  remainingContent: RichDoc | null
}

export interface DiagramHotspot {
  id: string
  x: number
  y: number
  label: string
  category: string
  description: string
}

export interface InteractiveDiagramExperience {
  kind: 'interactive-diagram'
  title: string
  introText: string
  imageUrl: string
  imageAlt: string
  hotspots: DiagramHotspot[]
  outroText: string
  remainingContent: RichDoc | null
}

export interface GuidedRevealSection {
  id: string
  title: string
  summary: string
  bodyDoc: RichDoc
}

export interface GuidedRevealExperience {
  kind: 'guided-reveal'
  title: string
  mascotIntro: string
  sections: GuidedRevealSection[]
}

export type LessonExperience =
  | CompareClassifyExperience
  | InteractiveDiagramExperience
  | GuidedRevealExperience

export interface ExperimentalProgressState {
  started: boolean
  revealedClues: string[]
  classifications: Record<string, string>
  solved: boolean
  inspectedHotspots: string[]
  revealedSections: string[]
}

export function createEmptyExperimentalProgress(): ExperimentalProgressState {
  return {
    started: false,
    revealedClues: [],
    classifications: {},
    solved: false,
    inspectedHotspots: [],
    revealedSections: [],
  }
}
