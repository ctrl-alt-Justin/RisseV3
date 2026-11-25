import type { StarColor } from './stars'

/*
 * How a star looks, from how the student does on its progression ladder.
 *
 *   Tiers:        Perfect 90–100% · Pass 50–89% · Fail below 50%
 *   Untested:     knowledge from a completed module that hasn't gone through the
 *                 ladder yet → a white star, just under the base size (WHITE_SIZE)
 *   Recall      → colour:  Perfect pink · Pass yellow · Fail indigo
 *   Application → size:    Perfect 64 · Pass 48 · Fail 32 (sample px, so 2 : 1.5 : 1)
 *
 * The samples are scaled from the smallest (32) to BASE_SIZE, the base star in
 * Your Space; a stage not tested yet keeps the base look for that property.
 */

export type Tier = 'perfect' | 'pass' | 'fail'

/** Orb diameter (frame px) of the smallest star: Application "Fail", and every untested star. */
export const BASE_SIZE = 38
/** Orb diameter (frame px) of a white (untested) star: follows BASE_SIZE, 2 px smaller (38 → 36). */
export const WHITE_SIZE = BASE_SIZE - 2

const SAMPLE = { perfect: 64, pass: 48, fail: 32 } as const
const scale = BASE_SIZE / SAMPLE.fail

export const RECALL_COLOR: Record<Tier, StarColor> = { perfect: 'pink', pass: 'yellow', fail: 'blue' }
export const APPLICATION_SIZE: Record<Tier, number> = {
  perfect: Math.round(SAMPLE.perfect * scale),
  pass: Math.round(SAMPLE.pass * scale),
  fail: BASE_SIZE,
}
/** The largest star, for spacing. */
export const MAX_SIZE = APPLICATION_SIZE.perfect

export function tierOf(score: number): Tier {
  if (score >= 0.9) return 'perfect'
  if (score >= 0.5) return 'pass'
  return 'fail'
}

/** Scores are 0–1, or null when the stage hasn't been tested. */
export type StageScores = { recall: number | null; application: number | null }

export type StarLook = {
  color: StarColor | 'white'
  size: number
  recall: Tier | null
  application: Tier | null
}

export function starLook({ recall, application }: StageScores): StarLook {
  const r = recall === null ? null : tierOf(recall)
  const a = application === null ? null : tierOf(application)
  return {
    color: r ? RECALL_COLOR[r] : 'white',
    size: a ? APPLICATION_SIZE[a] : r ? BASE_SIZE : WHITE_SIZE,
    recall: r,
    application: a,
  }
}
