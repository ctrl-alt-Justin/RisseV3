import { lazy } from 'react'
import type { UserRole } from './lib/database.types'

/*
 * Pages loaded on demand (mentor pages and the rich-text editor are large).
 * After sign-in, `prefetchPages` downloads the ones this user is likely to
 * open while the browser is idle, so opening them later is instant.
 */

const load = {
  classes: () => import('./pages/mentor/Classes'),
  classDetail: () => import('./pages/mentor/ClassDetail'),
  studentReport: () => import('./pages/mentor/StudentReport'),
  classInsights: () => import('./pages/mentor/ClassInsights'),
  library: () => import('./pages/mentor/Library'),
  moduleEditor: () => import('./pages/mentor/ModuleEditor'),
  moduleOverview: () => import('./pages/ModuleOverview'),
  lessonView: () => import('./pages/LessonView'),
}

export const Classes = lazy(() => load.classes().then((m) => ({ default: m.Classes })))
export const ClassDetail = lazy(() => load.classDetail().then((m) => ({ default: m.ClassDetail })))
export const StudentReport = lazy(() => load.studentReport().then((m) => ({ default: m.StudentReport })))
export const ClassInsights = lazy(() => load.classInsights().then((m) => ({ default: m.ClassInsights })))
export const Library = lazy(() => load.library().then((m) => ({ default: m.Library })))
export const ModuleEditor = lazy(() => load.moduleEditor().then((m) => ({ default: m.ModuleEditor })))
export const ModuleOverview = lazy(() => load.moduleOverview().then((m) => ({ default: m.ModuleOverview })))
export const LessonView = lazy(() => load.lessonView().then((m) => ({ default: m.LessonView })))
export const ScribbyDoPage = lazy(() => import('./pages/ScribbyDoPage').then((m) => ({ default: m.ScribbyDoPage })))

const BY_ROLE: Record<UserRole, (() => Promise<unknown>)[]> = {
  student: [load.moduleOverview, load.lessonView],
  mentor: [load.classes, load.classDetail, load.studentReport, load.classInsights, load.library, load.moduleEditor],
}

let done = false

/** Warm the browser cache with this role's on-demand pages, one at a time, when the browser is idle. */
export function prefetchPages(role: UserRole) {
  if (done) return
  done = true
  const queue = [...BY_ROLE[role]]
  // Safari has no requestIdleCallback; a short delay is close enough there.
  const idle = (fn: () => void) =>
    typeof window.requestIdleCallback === 'function'
      ? window.requestIdleCallback(fn, { timeout: 3000 })
      : globalThis.setTimeout(fn, 1500)
  const next = () => {
    const loader = queue.shift()
    if (loader) idle(() => void loader().then(next, next))
  }
  next()
}
