import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { evaluateCircuit } from '../src/plugins/scribby-do/engine/breadboard/circuitEngine.ts'
import {
  MAX_GUIDE_LENGTH,
  buildMentorActivitySnapshot,
  evaluateMentorGuideProgress,
  parseMentorGuide,
  serializeMentorGuide,
  suggestStepCheck,
  type MentorGuideV1,
} from '../src/plugins/scribby-do/engine/breadboard/guideSchema.ts'
import type { CircuitState } from '../src/plugins/scribby-do/types/breadboard/circuit.ts'

function emptyCircuit(): CircuitState {
  return { version: 1, components: [], wires: [], powerMap: {} }
}

describe('Scribby Do guideSchema (structured goal & auto-advancing steps)', () => {
  it('parses v1 JSON, handles legacy plain text gracefully, and returns null when empty', () => {
    assert.equal(parseMentorGuide(''), null)
    assert.equal(parseMentorGuide('   '), null)
    assert.equal(parseMentorGuide(null), null)

    const legacy = parseMentorGuide('Make the LED light up safely.')
    assert.deepEqual(legacy, {
      version: 1,
      goal: 'Make the LED light up safely.',
      steps: [],
    })

    const structured: MentorGuideV1 = {
      version: 1,
      goal: 'Light up an LED',
      steps: [
        { id: 's1', instruction: 'Place breadboard', check: 'has-breadboard' },
        { id: 's2', instruction: 'Connect battery', check: 'rails-powered' },
      ],
    }
    const raw = serializeMentorGuide(structured)
    assert.ok(raw.length < MAX_GUIDE_LENGTH)
    assert.deepEqual(parseMentorGuide(raw), structured)
  })

  it('suggests smart completion checks based on step instruction keywords', () => {
    assert.equal(suggestStepCheck('Drag a breadboard into the workspace'), 'has-breadboard')
    assert.equal(suggestStepCheck('Place a 9V battery next to the board'), 'has-battery')
    assert.equal(suggestStepCheck('Connect the battery to power the rails'), 'rails-powered')
    assert.equal(suggestStepCheck('Insert a 220 ohm resistor across the gap'), 'has-resistor')
    assert.equal(suggestStepCheck('Place the red LED into column 10'), 'has-led')
    assert.equal(suggestStepCheck('Add a push-button switch'), 'has-push-button')
    assert.equal(suggestStepCheck('Add a jumper wire between rows'), 'has-wire')
    assert.equal(suggestStepCheck('Complete circuit to light up the LED'), 'led-lit')
    assert.equal(suggestStepCheck('Record your observations in a notebook'), 'manual')
  })

  it('strictly unlocks steps sequentially and keeps future steps hidden from Risse mentorActivity', () => {
    const guide: MentorGuideV1 = {
      version: 1,
      goal: 'Light up an LED',
      steps: [
        { id: 's1', instruction: 'Place breadboard', check: 'has-breadboard' },
        { id: 's2', instruction: 'Connect battery to power rails', check: 'rails-powered' },
        { id: 's3', instruction: 'Add resistor & LED', check: 'has-led' },
        { id: 's4', instruction: 'Complete circuit to light up the LED', check: 'led-lit' },
      ],
    }

    // Initial empty board -> Step 1 active, Steps 2..4 locked
    let circuit = emptyCircuit()
    let evalResult = evaluateCircuit(circuit.components, circuit.wires)
    let progress = evaluateMentorGuideProgress(guide, circuit, evalResult)
    assert.ok(progress)
    assert.equal(progress.completedSteps.length, 0)
    assert.equal(progress.activeStep?.id, 's1')
    assert.equal(progress.lockedStepCount, 3)
    assert.equal(progress.allStepsCompleted, false)

    let activity = buildMentorActivitySnapshot(progress)
    assert.deepEqual(activity, {
      goal: 'Light up an LED',
      currentStepNumber: 1,
      totalSteps: 4,
      currentStepInstruction: 'Place breadboard',
      completedSteps: [],
      allStepsCompleted: false,
    })

    // Step 1 satisfied: place breadboard -> Step 2 unlocks
    circuit = {
      ...circuit,
      components: [
        {
          id: 'bb-1',
          type: 'breadboard',
          x: 100,
          y: 100,
          width: 400,
          height: 300,
          rotation: 0,
          terminals: {},
        },
      ],
    }
    evalResult = evaluateCircuit(circuit.components, circuit.wires)
    progress = evaluateMentorGuideProgress(guide, circuit, evalResult)
    assert.equal(progress?.completedSteps.length, 1)
    assert.equal(progress?.activeStep?.id, 's2')
    assert.equal(progress?.lockedStepCount, 2)

    // Wire battery + resistor + LED properly so rails are powered & LED lights up cleanly -> completes all 4 steps
    circuit = {
      version: 1,
      powerMap: {},
      components: [
        ...circuit.components,
        {
          id: 'bat-1',
          type: 'battery',
          x: 20,
          y: 100,
          width: 80,
          height: 120,
          rotation: 0,
          terminals: { positive: 'pt-plus-1', negative: 'pt-minus-1' },
        },
        {
          id: 'res-1',
          type: 'resistor',
          x: 200,
          y: 200,
          width: 60,
          height: 20,
          rotation: 0,
          terminals: { t1: 't-j-2', t2: 't-j-6' },
        },
        {
          id: 'led-1',
          type: 'led',
          x: 280,
          y: 200,
          width: 40,
          height: 40,
          rotation: 0,
          terminals: { anode: 't-f-6', cathode: 't-f-8' },
        },
      ],
      wires: [
        {
          id: 'w-pos',
          color: '#e53935',
          startHole: 'pt-plus-2',
          endHole: 't-g-2',
          isConnected: true,
        },
        {
          id: 'w-neg',
          color: '#222222',
          startHole: 't-g-8',
          endHole: 'pt-minus-8',
          isConnected: true,
        },
      ],
    }
    evalResult = evaluateCircuit(circuit.components, circuit.wires)
    assert.equal(evalResult.isPowered, true)
    assert.equal(evalResult.ledLit, true)
    assert.equal(evalResult.isShortCircuit, false)

    progress = evaluateMentorGuideProgress(guide, circuit, evalResult)
    assert.equal(progress?.completedSteps.length, 4)
    assert.equal(progress?.activeStep, null)
    assert.equal(progress?.lockedStepCount, 0)
    assert.equal(progress?.allStepsCompleted, true)

    activity = buildMentorActivitySnapshot(progress)
    assert.equal(activity?.allStepsCompleted, true)
    assert.equal(activity?.currentStepNumber, 4)
    assert.equal(activity?.currentStepInstruction, null)
  })

  it('supports manual observation steps without blocking sequential progress', () => {
    const guide: MentorGuideV1 = {
      version: 1,
      goal: 'Observe circuit layout',
      steps: [
        { id: 'm1', instruction: 'Read the breadboard labels', check: 'manual' },
        { id: 'm2', instruction: 'Place breadboard', check: 'has-breadboard' },
      ],
    }

    const circuit = emptyCircuit()
    const evalResult = evaluateCircuit(circuit.components, circuit.wires)

    const beforeDone = evaluateMentorGuideProgress(guide, circuit, evalResult, new Set())
    assert.equal(beforeDone?.activeStep?.id, 'm1')
    assert.equal(beforeDone?.lockedStepCount, 1)

    const afterDone = evaluateMentorGuideProgress(guide, circuit, evalResult, new Set(['m1']))
    assert.equal(afterDone?.completedSteps.length, 1)
    assert.equal(afterDone?.activeStep?.id, 'm2')
    assert.equal(afterDone?.lockedStepCount, 0)
  })
})
