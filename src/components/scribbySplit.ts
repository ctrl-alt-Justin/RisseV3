import { createContext, useContext } from 'react'
import type { ModulePlugin } from '../lib/database.types'

export type ScribbyLayoutMode = 'module-only' | 'split' | 'scribby-only'

export interface ScribbySession {
  storageKey: string
  moduleTitle: string
  mentorGuide: string
  lessonId?: string
  canAskRisse: boolean
  returnPath: string
  modulesPath: string
  modulesLabel: string
}

export interface ScribbySplitContextValue {
  mode: ScribbyLayoutMode
  session: ScribbySession | null
  splitRatio: number
  scribbySide: 'left' | 'right'
  openSession: (session: ScribbySession, initialMode?: 'split' | 'scribby-only') => void
  openSandbox: (initialMode?: 'split' | 'scribby-only', returnPath?: string) => void
  openActivity: (
    activity: ModulePlugin,
    moduleTitle: string,
    returnPath: string,
    initialMode?: 'split' | 'scribby-only',
  ) => void
  setMode: (mode: ScribbyLayoutMode) => void
  toggleSplit: () => void
  swapSides: () => void
  setSplitRatio: (ratio: number) => void
  closeScribby: () => void
  goToModules: () => void
}

export const ScribbySplitContext = createContext<ScribbySplitContextValue | null>(null)

export function useScribbySplit(): ScribbySplitContextValue {
  const ctx = useContext(ScribbySplitContext)
  if (!ctx) {
    throw new Error('useScribbySplit must be used inside ScribbySplitShell')
  }
  return ctx
}

export function useOptionalScribbySplit(): ScribbySplitContextValue | null {
  return useContext(ScribbySplitContext)
}
