import assert from 'node:assert/strict'
import { test } from 'node:test'
import { buildCircuitContextSnapshot } from '../src/plugins/scribby-do/engine/breadboard/circuitContextBuilder.ts'
import { evaluateCircuit } from '../src/plugins/scribby-do/engine/breadboard/circuitEngine.ts'
import { getHoleById } from '../src/plugins/scribby-do/engine/breadboard/breadboardTopology.ts'
import {
  BREADBOARD_ASPECT,
  MAX_BOARD_SCALE,
  MIN_BOARD_SCALE,
  MIN_BOARD_VISIBLE_PX,
  clampBreadboardBounds,
  computeTransformedBreadboardBounds,
  deriveUserTransformFromBounds,
  getAutoFitBreadboardBounds,
  imgToCanvas,
  reslotComponentForBoard,
  resizeBreadboardFromCorner,
  slotComponentOnBreadboard,
  zoomBreadboardAroundPoint,
} from '../src/plugins/scribby-do/engine/breadboard/componentSlotting.ts'
import type { JumperWire, PlacedComponent } from '../src/plugins/scribby-do/types/breadboard/circuit.ts'

function comp(
  id: string,
  type: PlacedComponent['type'],
  terminals: Record<string, string | null>
): PlacedComponent {
  return { id, type, x: 0, y: 0, width: 100, height: 100, rotation: 0, terminals }
}

function wire(id: string, startHole: string, endHole: string): JumperWire {
  return { id, color: '#e53935', startHole, endHole, isConnected: true }
}

test('evaluateCircuit tracks per-LED illumination and handles multiple resistors', () => {
  const battery = comp('bat-1', 'battery', { positive: 'pt-plus-1', negative: 'pt-minus-1' })

  // Two LEDs: only led-1 is wired in series with res-2 (res-1 is un-wired)
  const unWiredResistor = comp('res-1', 'resistor', {})
  const wiredResistor = comp('res-2', 'resistor', { t1: 't-j-2', t2: 't-j-6' })
  const wiredLed = comp('led-1', 'led', { anode: 't-f-6', cathode: 't-f-8' })
  const unWiredLed = comp('led-2', 'led', {})

  const wires = [
    wire('w-pos', 'pt-plus-2', 't-g-2'),
    wire('w-neg', 't-g-8', 'pt-minus-8'),
  ]

  const components = [battery, unWiredResistor, wiredResistor, wiredLed, unWiredLed]
  const evalResult = evaluateCircuit(components, wires)

  assert.equal(evalResult.ledLit, true)
  assert.equal(evalResult.litLedIds.has('led-1'), true)
  assert.equal(evalResult.litLedIds.has('led-2'), false)
  assert.equal(evalResult.burnedOutLedIds.size, 0)

  const snapshot = buildCircuitContextSnapshot(components, wires, evalResult, 1)
  const led1Snap = snapshot.components.find(c => c.id === 'led-1')
  const led2Snap = snapshot.components.find(c => c.id === 'led-2')
  assert.equal(led1Snap?.state.isLit, true)
  assert.equal(led2Snap?.state.isLit, false)
})

test('evaluateCircuit supports two resistors in series and distinguishes parallel protected vs unprotected LEDs', () => {
  const battery = comp('bat-1', 'battery', { positive: 'pt-plus-1', negative: 'pt-minus-1' })
  const r1 = comp('res-1', 'resistor', { t1: 't-j-2', t2: 't-j-4' })
  const r2 = comp('res-2', 'resistor', { t1: 't-i-4', t2: 't-i-6' })
  const protectedLed = comp('led-safe', 'led', { anode: 't-f-6', cathode: 't-f-8' })
  const directLed = comp('led-direct', 'led', { anode: 't-j-12', cathode: 't-j-14' })

  const wires = [
    wire('w-1', 'pt-plus-2', 't-g-2'),
    wire('w-2', 't-g-8', 'pt-minus-8'),
    wire('w-3', 'pt-plus-12', 't-f-12'),
    wire('w-4', 't-f-14', 'pt-minus-14'),
  ]

  const evalResult = evaluateCircuit([battery, r1, r2, protectedLed, directLed], wires)
  assert.equal(evalResult.litLedIds.has('led-safe'), true)
  assert.equal(evalResult.burnedOutLedIds.has('led-safe'), false)
  assert.equal(evalResult.burnedOutLedIds.has('led-direct'), true)
  assert.equal(evalResult.litLedIds.has('led-direct'), false)
  assert.equal(evalResult.ledLit, true)
  assert.equal(evalResult.ledBurnedOut, true)
})

test('evaluateCircuit does not light LED when resistor is in parallel across rails and LED shares one rail', () => {
  const battery = comp('bat-1', 'battery', { positive: 'pt-plus-1', negative: 'pt-minus-1' })
  const parallelResistor = comp('res-1', 'resistor', { t1: 't-j-2', t2: 't-j-4' })
  const sameRailLed = comp('led-1', 'led', { anode: 't-j-10', cathode: 't-j-12' })

  const wires = [
    wire('w-r1', 'pt-plus-2', 't-g-2'),
    wire('w-r2', 't-g-4', 'pt-minus-4'),
    wire('w-l1', 'pt-plus-10', 't-f-10'),
    wire('w-l2', 'pt-plus-12', 't-f-12'),
  ]

  const evalResult = evaluateCircuit([battery, parallelResistor, sameRailLed], wires)
  assert.equal(evalResult.ledLit, false)
  assert.equal(evalResult.litLedIds.size, 0)
  assert.equal(evalResult.burnedOutLedIds.size, 0)
})

test('evaluateCircuit detects reversed LED and direct short circuit cleanly', () => {
  const battery = comp('bat-1', 'battery', { positive: 'pt-plus-1', negative: 'pt-minus-1' })
  const resistor = comp('res-1', 'resistor', { t1: 't-j-2', t2: 't-j-6' })
  const reversedLed = comp('led-rev', 'led', { anode: 't-f-8', cathode: 't-f-6' })

  const wires = [
    wire('w-pos', 'pt-plus-2', 't-g-2'),
    wire('w-neg', 't-g-8', 'pt-minus-8'),
  ]

  const revEval = evaluateCircuit([battery, resistor, reversedLed], wires)
  assert.equal(revEval.ledReversed, true)
  assert.equal(revEval.litLedIds.size, 0)
  assert.equal(revEval.burnedOutLedIds.size, 0)

  const shortEval = evaluateCircuit(
    [battery, resistor, reversedLed],
    [...wires, wire('w-short', 'pt-plus-3', 'pt-minus-3')]
  )
  assert.equal(shortEval.isShortCircuit, true)
  assert.equal(shortEval.litLedIds.size, 0)
  assert.equal(shortEval.burnedOutLedIds.size, 0)
})

test('reslotComponentForBoard keeps slotted LED, resistor, and push-button locked to breadboard holes across resizes', () => {
  const fullBoard = { x: 100, y: 60, width: 900, height: 730 }
  const splitBoard = { x: 30, y: 50, width: 460, height: 373 }

  const slottedLed = slotComponentOnBreadboard('led', 420, 420, fullBoard)
  const slottedRes = slotComponentOnBreadboard('resistor', 350, 260, fullBoard)
  const slottedBtn = slotComponentOnBreadboard('push-button', 520, 320, fullBoard)
  assert(slottedLed && slottedRes && slottedBtn)

  const ledComp = { ...comp('led-1', 'led', slottedLed.terminals), ...slottedLed }
  const resComp = { ...comp('res-1', 'resistor', slottedRes.terminals), ...slottedRes }
  const btnComp = { ...comp('btn-1', 'push-button', slottedBtn.terminals), ...slottedBtn }

  const rescaledLed = reslotComponentForBoard(ledComp, splitBoard, fullBoard)
  const rescaledRes = reslotComponentForBoard(resComp, splitBoard, fullBoard)
  const rescaledBtn = reslotComponentForBoard(btnComp, splitBoard, fullBoard)

  const anodeHole = getHoleById(rescaledLed.terminals['anode']!)!
  const expectedAnode = imgToCanvas(anodeHole.x, anodeHole.y, splitBoard)
  const actualAnodeX = rescaledLed.x + (53.5 / 187) * rescaledLed.width
  const actualAnodeY = rescaledLed.y + (384 / 385) * rescaledLed.height
  assert(Math.abs(actualAnodeX - expectedAnode.x) < 0.01)
  assert(Math.abs(actualAnodeY - expectedAnode.y) < 0.01)

  const resHole1 = getHoleById(rescaledRes.terminals['t1']!)!
  const expectedRes1 = imgToCanvas(resHole1.x, resHole1.y, splitBoard)
  assert(Math.abs(rescaledRes.x - expectedRes1.x) < 0.01)
  assert(Math.abs(rescaledRes.y + (112 / 134) * rescaledRes.height - expectedRes1.y) < 0.01)

  const btnHoleTL = getHoleById(rescaledBtn.terminals['t1_a']!)!
  const expectedBtnTL = imgToCanvas(btnHoleTL.x, btnHoleTL.y, splitBoard)
  assert(Math.abs(rescaledBtn.x + (44 / 322) * rescaledBtn.width - expectedBtnTL.x) < 0.01)
  assert(Math.abs(rescaledBtn.y + (6 / 408) * rescaledBtn.height - expectedBtnTL.y) < 0.01)

  // Round-trip back to fullBoard restores original coordinates without cumulative drift
  const restoredLed = reslotComponentForBoard(rescaledLed, fullBoard, splitBoard)
  assert(Math.abs(restoredLed.x - ledComp.x) < 0.01)
  assert(Math.abs(restoredLed.y - ledComp.y) < 0.01)
  assert(Math.abs(restoredLed.width - ledComp.width) < 0.01)
})

test('breadboard transform helpers lock aspect ratio, clamp scale/pan, and preserve alignment at min/max zoom', () => {
  const fullCanvas = { w: 1200, h: 760 }
  const splitCanvas = { w: 620, h: 720 }

  const fullFit = getAutoFitBreadboardBounds(fullCanvas.w, fullCanvas.h, false)
  assert(Math.abs(fullFit.width / fullFit.height - BREADBOARD_ASPECT) < 0.01)

  // Zoom around cursor focal point preserves relative focal coordinates and clamps scale
  const zoomedIn = zoomBreadboardAroundPoint(
    fullFit,
    MAX_BOARD_SCALE + 0.5,
    { x: fullCanvas.w * 0.5, y: fullCanvas.h * 0.5 },
    fullCanvas.w,
    fullCanvas.h,
    fullFit
  )
  assert.equal(zoomedIn.width, Math.round(fullFit.width * MAX_BOARD_SCALE))
  assert(Math.abs(zoomedIn.width / zoomedIn.height - BREADBOARD_ASPECT) < 0.01)

  const zoomedOut = zoomBreadboardAroundPoint(
    fullFit,
    MIN_BOARD_SCALE - 0.2,
    { x: fullCanvas.w * 0.5, y: fullCanvas.h * 0.5 },
    fullCanvas.w,
    fullCanvas.h,
    fullFit
  )
  assert.equal(zoomedOut.width, Math.round(fullFit.width * MIN_BOARD_SCALE))
  assert(Math.abs(zoomedOut.width / zoomedOut.height - BREADBOARD_ASPECT) < 0.01)

  // Soft-clamp keeps at least MIN_BOARD_VISIBLE_PX inside canvas
  const offLeft = clampBreadboardBounds(
    { x: -5000, y: -5000, width: fullFit.width, height: fullFit.height },
    fullCanvas.w,
    fullCanvas.h,
    fullFit
  )
  assert(offLeft.x + offLeft.width >= MIN_BOARD_VISIBLE_PX)
  assert(offLeft.y + offLeft.height >= MIN_BOARD_VISIBLE_PX)

  // Corner resize pins the opposite corner
  const seResize = resizeBreadboardFromCorner('se', fullFit.width * 1.3, fullFit.x, fullFit.y, fullCanvas.w, fullCanvas.h, fullFit)
  assert.equal(seResize.x, fullFit.x)
  assert.equal(seResize.y, fullFit.y)
  assert(Math.abs(seResize.width / seResize.height - BREADBOARD_ASPECT) < 0.01)

  const nwAnchorX = fullFit.x + fullFit.width
  const nwAnchorY = fullFit.y + fullFit.height
  const nwResize = resizeBreadboardFromCorner('nw', fullFit.width * 0.7, nwAnchorX, nwAnchorY, fullCanvas.w, fullCanvas.h, fullFit)
  assert.equal(nwResize.x + nwResize.width, nwAnchorX)
  assert.equal(nwResize.y + nwResize.height, nwAnchorY)

  // Preserve manual zoom/offset proportionally across fullscreen -> split resize
  const manualBounds = { x: fullFit.x + 80, y: fullFit.y - 30, width: Math.round(fullFit.width * 1.25), height: Math.round((fullFit.width * 1.25) / BREADBOARD_ASPECT) }
  const userT = deriveUserTransformFromBounds(manualBounds, fullCanvas.w, fullCanvas.h, fullFit)
  const splitBounds = computeTransformedBreadboardBounds(splitCanvas.w, splitCanvas.h, true, userT)
  const splitFit = getAutoFitBreadboardBounds(splitCanvas.w, splitCanvas.h, true)
  assert(Math.abs(splitBounds.width / splitFit.width - 1.25) < 0.02)
  assert(Math.abs(splitBounds.width / splitBounds.height - BREADBOARD_ASPECT) < 0.01)

  // Slotted LED at min & max zoom stays locked to exact hole coordinates
  const slottedLed = slotComponentOnBreadboard('led', fullFit.x + fullFit.width * 0.5, fullFit.y + fullFit.height * 0.5, fullFit)!
  const ledComp = { ...comp('led-z', 'led', slottedLed.terminals), ...slottedLed }
  for (const targetBounds of [zoomedOut, zoomedIn, splitBounds]) {
    const rescaled = reslotComponentForBoard(ledComp, targetBounds, fullFit)
    const anodeHole = getHoleById(rescaled.terminals['anode']!)!
    const expected = imgToCanvas(anodeHole.x, anodeHole.y, targetBounds)
    const actualX = rescaled.x + (53.5 / 187) * rescaled.width
    const actualY = rescaled.y + (384 / 385) * rescaled.height
    assert(Math.abs(actualX - expected.x) < 0.01)
    assert(Math.abs(actualY - expected.y) < 0.01)
  }
})
