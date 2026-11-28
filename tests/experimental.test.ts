import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { parseRichDocToExperience } from '../src/experimental/parseRichDocToExperience.ts'
import {
  clearLocalExperienceConfig,
  getLocalExperienceConfig,
  hasLocalExperienceConfig,
  resolveLessonExperience,
  saveLocalExperienceConfig,
} from '../src/experimental/resolveLessonExperience.ts'
import type { LessonExperience, RichDoc } from '../src/experimental/types.ts'

function textNode(text: string, bold = false) {
  return bold
    ? { type: 'text', text, marks: [{ type: 'bold' }] }
    : { type: 'text', text }
}

function paragraph(...parts: ReturnType<typeof textNode>[]) {
  return { type: 'paragraph', content: parts }
}

function tableCell(text: string, header = false) {
  return {
    type: header ? 'tableHeader' : 'tableCell',
    content: [paragraph(textNode(text))],
  }
}

function tableRow(cells: string[], header = false) {
  return {
    type: 'tableRow',
    content: cells.map((cell) => tableCell(cell, header)),
  }
}

describe('parseRichDocToExperience (subject-agnostic TipTap AST adapter)', () => {
  it('converts a 2-column English grammar comparison table into compare-classify', () => {
    const doc: RichDoc = {
      type: 'doc',
      content: [
        paragraph(textNode('Compare how the subject behaves in these two sentence styles.')),
        {
          type: 'table',
          content: [
            tableRow(['Active Voice', 'Passive Voice'], true),
            tableRow([
              'The subject performs the action directly.',
              'The subject receives the action of the verb.',
            ]),
            tableRow([
              'Example: "The chef baked the bread."',
              'Example: "The bread was baked by the chef."',
            ]),
            tableRow([
              'Keeps sentences direct, punchy, and concise.',
              'Useful when the doer is unknown or less important.',
            ]),
          ],
        },
        paragraph(textNode('Try rewriting two sentences in your notebook using both voices.')),
      ],
    }

    const exp = parseRichDocToExperience('Active vs Passive Voice', doc)
    assert.ok(exp)
    assert.equal(exp.kind, 'compare-classify')
    assert.deepEqual(exp.choices, ['Active Voice', 'Passive Voice'])
    assert.equal(exp.items.length, 2)

    for (const item of exp.items) {
      assert.ok(item.clues.length >= 2 && item.clues.length <= 4)
      assert.equal(item.correctChoice, item.revealedTitle)
      assert.ok(exp.choices.includes(item.correctChoice))
    }

    const allCluesText = exp.items.flatMap((i) => i.clues.map((c) => c.text)).join(' ')
    assert.match(allCluesText, /chef baked the bread/)
    assert.match(allCluesText, /receives the action/)

    assert.ok(exp.remainingContent)
    assert.equal(exp.remainingContent.type, 'doc')
    assert.equal(exp.remainingContent.content?.length, 1)
  })

  it('converts a 2-column CAD / engineering comparison table cleanly', () => {
    const doc: RichDoc = {
      type: 'doc',
      content: [
        {
          type: 'table',
          content: [
            tableRow(['Extrude Boss', 'Revolve Boss'], true),
            tableRow([
              'Pulls a 2D sketch straight along a linear vector.',
              'Sweeps a 2D profile circularly around a central axis.',
            ]),
            tableRow([
              'Ideal for brackets, plates, and prismatic housings.',
              'Ideal for shafts, pulleys, and cylindrical gears.',
            ]),
          ],
        },
      ],
    }

    const exp = parseRichDocToExperience('3D Solid Features', doc)
    assert.ok(exp)
    assert.equal(exp.kind, 'compare-classify')
    assert.deepEqual(exp.choices, ['Extrude Boss', 'Revolve Boss'])
    assert.equal(exp.items.length, 2)
    assert.equal(exp.remainingContent, null)
  })

  it('converts a 2-column Term/Description table into compare-classify cards', () => {
    const doc: RichDoc = {
      type: 'doc',
      content: [
        {
          type: 'table',
          content: [
            tableRow(['Term', 'Description'], true),
            tableRow([
              'Resistor',
              'Limits electrical current flow through a branch. Measured in ohms using colored bands.',
            ]),
            tableRow([
              'Capacitor',
              'Stores energy temporarily in an electric field. Smooths sudden voltage ripples.',
            ]),
            tableRow([
              'Diode',
              'Allows current to travel cleanly in one direction only. Blocks reverse flow.',
            ]),
          ],
        },
      ],
    }

    const exp = parseRichDocToExperience('Core Passive Components', doc)
    assert.ok(exp)
    assert.equal(exp.kind, 'compare-classify')
    assert.deepEqual(exp.choices, ['Resistor', 'Capacitor', 'Diode'])
    assert.equal(exp.items.length, 3)
    for (const item of exp.items) {
      assert.ok(item.clues.length >= 2)
    }
  })

  it('converts an image + bullet list into interactive-diagram with percentage hotspots', () => {
    const doc: RichDoc = {
      type: 'doc',
      content: [
        paragraph(textNode('Inspect how each sub-assembly works together on the workbench.')),
        {
          type: 'image',
          attrs: {
            src: 'https://example.com/robot-arm-diagram.png',
            alt: 'Articulated robot arm diagram',
          },
        },
        {
          type: 'bulletList',
          content: [
            {
              type: 'listItem',
              content: [
                paragraph(
                  textNode('Base Turret', true),
                  textNode(': Rotates the entire upper linkage 360 degrees.'),
                ),
              ],
            },
            {
              type: 'listItem',
              content: [
                paragraph(
                  textNode('Shoulder Actuator', true),
                  textNode(': Provides high torque to lift the main boom.'),
                ),
              ],
            },
            {
              type: 'listItem',
              content: [
                paragraph(
                  textNode('End Effector', true),
                  textNode(': Grips or welds parts at the target coordinate.'),
                ),
              ],
            },
          ],
        },
        paragraph(textNode('Next lesson covers inverse kinematics.')),
      ],
    }

    const exp = parseRichDocToExperience('Arm Anatomy', doc)
    assert.ok(exp)
    assert.equal(exp.kind, 'interactive-diagram')
    assert.equal(exp.imageUrl, 'https://example.com/robot-arm-diagram.png')
    assert.equal(exp.hotspots.length, 3)

    for (const spot of exp.hotspots) {
      assert.ok(spot.x > 0 && spot.x < 100)
      assert.ok(spot.y > 0 && spot.y < 100)
      assert.ok(spot.label.length > 0)
      assert.ok(spot.category.length > 0)
      assert.ok(spot.description.length > 0)
    }

    assert.equal(exp.hotspots[0].label, 'Base Turret')
    assert.match(exp.hotspots[0].description, /360 degrees/)
    assert.match(exp.outroText, /inverse kinematics/)
  })

  it('converts multi-heading plain-text lessons into guided-reveal sections', () => {
    const doc: RichDoc = {
      type: 'doc',
      content: [
        paragraph(textNode('Every system starts with clear communication between blocks.')),
        { type: 'heading', attrs: { level: 2 }, content: [textNode('1. Framing the Problem')] },
        paragraph(
          textNode('Write down the input constraints and desired output before touching tools.'),
        ),
        { type: 'heading', attrs: { level: 2 }, content: [textNode('2. Testing Assumptions')] },
        paragraph(
          textNode('Verify edge cases on a small prototype before committing to a final build.'),
        ),
      ],
    }

    const exp = parseRichDocToExperience('Design Workflow', doc)
    assert.ok(exp)
    assert.equal(exp.kind, 'guided-reveal')
    assert.equal(exp.sections.length, 2)
    assert.equal(exp.sections[0].title, '1. Framing the Problem')
    assert.equal(exp.sections[1].title, '2. Testing Assumptions')
    assert.match(exp.mascotIntro, /clear communication/)
  })

  it('returns null (Tier 3 fallback) for empty or very short lessons', () => {
    assert.equal(parseRichDocToExperience('Empty', null), null)
    assert.equal(parseRichDocToExperience('Blank', { type: 'doc', content: [] }), null)
    assert.equal(
      parseRichDocToExperience('Too Short', {
        type: 'doc',
        content: [paragraph(textNode('Quick note.'))],
      }),
      null,
    )
  })
})

describe('resolveLessonExperience 3-tier fallback', () => {
  it('prefers Tier 1 explicit config over Tier 2 automatic AST adaptation', () => {
    const override: LessonExperience = {
      kind: 'guided-reveal',
      title: 'Custom Override',
      mascotIntro: 'Custom hook',
      sections: [
        {
          id: 's1',
          title: 'Custom Section 1',
          summary: 'Summary 1',
          bodyDoc: { type: 'doc', content: [paragraph(textNode('Custom body text 1.'))] },
        },
        {
          id: 's2',
          title: 'Custom Section 2',
          summary: 'Summary 2',
          bodyDoc: { type: 'doc', content: [paragraph(textNode('Custom body text 2.'))] },
        },
      ],
    }

    const resolved = resolveLessonExperience(
      {
        id: 'lesson-123',
        title: 'Ignored Title',
        content: {
          type: 'doc',
          content: [
            paragraph(textNode('First long paragraph that exceeds the character threshold easily.')),
            paragraph(textNode('Second long paragraph that would normally become guided reveal.')),
          ],
        },
      },
      { explicitRegistry: { 'lesson-123': override } },
    )

    assert.deepEqual(resolved, override)
  })

  it('persists mentor-authored localStorage configs and reverts to auto-adapt when cleared', () => {
    const store = new Map<string, string>()
    const descriptor = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      value: {
        getItem: (k: string) => store.get(k) ?? null,
        setItem: (k: string, v: string) => {
          store.set(k, v)
        },
        removeItem: (k: string) => {
          store.delete(k)
        },
      },
    })

    try {
      const lesson = {
        id: 'lesson-local-1',
        title: 'Sensors',
        content: {
          type: 'doc' as const,
          content: [
            paragraph(textNode('First detailed paragraph introducing how input sensors work.')),
            paragraph(textNode('Second detailed paragraph explaining calibration steps.')),
          ],
        },
      }

      assert.equal(hasLocalExperienceConfig(lesson.id), false)
      assert.equal(resolveLessonExperience(lesson)?.kind, 'guided-reveal')

      const customDiagram: LessonExperience = {
        kind: 'interactive-diagram',
        title: 'Custom Sensor Map',
        introText: 'Tap pins below',
        imageUrl: 'https://example.com/sensor-board.png',
        imageAlt: 'Sensor board',
        hotspots: [
          {
            id: 'pin-1',
            x: 40,
            y: 55,
            label: 'Thermistor',
            category: 'Input',
            description: 'Changes resistance based on temperature.',
          },
        ],
        outroText: '',
        remainingContent: null,
      }

      saveLocalExperienceConfig(lesson.id, customDiagram)
      assert.equal(hasLocalExperienceConfig(lesson.id), true)
      assert.deepEqual(getLocalExperienceConfig(lesson.id), customDiagram)
      assert.deepEqual(resolveLessonExperience(lesson), customDiagram)

      clearLocalExperienceConfig(lesson.id)
      assert.equal(hasLocalExperienceConfig(lesson.id), false)
      assert.equal(resolveLessonExperience(lesson)?.kind, 'guided-reveal')
    } finally {
      if (descriptor) {
        Object.defineProperty(globalThis, 'localStorage', descriptor)
      } else {
        delete (globalThis as Record<string, unknown>).localStorage
      }
    }
  })
})
