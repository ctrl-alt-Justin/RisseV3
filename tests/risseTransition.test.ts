import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  computeRadialMetrics,
  resolveReturnTarget,
} from '../src/components/risseTransition.ts'

describe('computeRadialMetrics for radial Ask Risse reveal', () => {
  it('computes exact mascot center and full-coverage radius in 1920x1080 fullscreen', () => {
    const shellRect = { left: 0, top: 0, width: 1920, height: 1080 }
    const originRect = { left: 1812, top: 972, width: 84, height: 84 }

    const { cx, cy, maxRadius } = computeRadialMetrics(shellRect, originRect)
    assert.equal(cx, 1854)
    assert.equal(cy, 1014)

    // Distance to farthest corner (0, 0) must be strictly covered
    const farthestCornerDist = Math.hypot(cx, cy)
    assert.ok(maxRadius > farthestCornerDist)
  })

  it('computes container-relative center in 50/50 split-screen pane', () => {
    const shellRect = { left: 0, top: 0, width: 960, height: 1080 }
    const originRect = { left: 874, top: 994, width: 68, height: 68 }

    const { cx, cy, maxRadius } = computeRadialMetrics(shellRect, originRect)
    assert.equal(cx, 908)
    assert.equal(cy, 1028)
    assert.ok(maxRadius > Math.hypot(cx, cy))
  })

  it('falls back cleanly when origin element rect is omitted', () => {
    const shellRect = { left: 0, top: 0, width: 1280, height: 800 }
    const { cx, cy, maxRadius } = computeRadialMetrics(shellRect, null)
    assert.ok(cx > 0 && cx < 1280)
    assert.ok(cy > 0 && cy < 800)
    assert.ok(maxRadius > Math.hypot(cx, cy))
  })
})

describe('resolveReturnTarget for reverse Ask Risse collapse', () => {
  it('uses browser back when prior history exists', () => {
    assert.deepEqual(resolveReturnTarget('/modules/m1', 3, '/'), { type: 'back' })
  })

  it('falls back to stored returnPath or fallbackPath when opened directly', () => {
    assert.deepEqual(resolveReturnTarget('/modules/m1/lessons/l1', 1, '/'), {
      type: 'path',
      path: '/modules/m1/lessons/l1',
    })
    assert.deepEqual(resolveReturnTarget(null, 1, '/'), {
      type: 'path',
      path: '/',
    })
  })
})
