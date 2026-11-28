import {
  Check,
  Crosshair,
  Eye,
  ImageUp,
  Plus,
  RotateCcw,
  Save,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react'
import { useRef, useState, type MouseEvent } from 'react'
import { uploadLessonImage } from '../data/media'
import { ExperimentalLessonView } from './ExperimentalLessonView'
import { parseRichDocToExperience } from './parseRichDocToExperience'
import {
  clearLocalExperienceConfig,
  getLocalExperienceConfig,
  saveLocalExperienceConfig,
} from './resolveLessonExperience'
import type {
  CompareClassifyExperience,
  CompareClassifyItem,
  DiagramHotspot,
  InteractiveDiagramExperience,
  LessonExperience,
  RichDoc,
  TipTapNode,
} from './types'

export interface MentorInteractiveLessonEditorProps {
  lessonId: string
  lessonTitle: string
  lessonContent: RichDoc | null
}

type AuthoringMode = 'auto' | 'compare-classify' | 'interactive-diagram'

function extractLessonImages(doc: RichDoc | null): Array<{ src: string; alt: string }> {
  if (!doc || !Array.isArray(doc.content)) return []
  const found: Array<{ src: string; alt: string }> = []
  const seen = new Set<string>()
  const walk = (nodes: unknown[]) => {
    for (const raw of nodes) {
      if (!raw || typeof raw !== 'object') continue
      const node = raw as TipTapNode
      if (node.type === 'image') {
        const src = typeof node.attrs?.src === 'string' ? node.attrs.src.trim() : ''
        const alt = typeof node.attrs?.alt === 'string' ? node.attrs.alt.trim() : ''
        if (src && !seen.has(src)) {
          seen.add(src)
          found.push({ src, alt })
        }
      }
      if (Array.isArray(node.content)) walk(node.content)
    }
  }
  walk(doc.content)
  return found
}

function buildStarterCompare(
  lessonTitle: string,
  lessonContent: RichDoc | null,
  saved: LessonExperience | null,
): CompareClassifyExperience {
  if (saved?.kind === 'compare-classify') return saved
  const adapted = parseRichDocToExperience(lessonTitle, lessonContent)
  if (adapted?.kind === 'compare-classify') return adapted
  const title = lessonTitle.trim() || 'Lesson Mystery'
  return {
    kind: 'compare-classify',
    title,
    introText: '',
    mascotHook: `Inspect the clues on each card and match them to the right concept in "${title}".`,
    choices: ['Concept A', 'Concept B'],
    items: [
      {
        id: 'mystery-1',
        mysteryLabel: 'Mystery A',
        revealedTitle: 'Concept A',
        clues: [
          { id: 'mystery-1-clue-1', text: 'First observable clue for Concept A.' },
          { id: 'mystery-1-clue-2', text: 'Second distinguishing detail for Concept A.' },
        ],
        correctChoice: 'Concept A',
        hint: 'Look closely at clue #1 and compare how it behaves.',
      },
      {
        id: 'mystery-2',
        mysteryLabel: 'Mystery B',
        revealedTitle: 'Concept B',
        clues: [
          { id: 'mystery-2-clue-1', text: 'First observable clue for Concept B.' },
          { id: 'mystery-2-clue-2', text: 'Second distinguishing detail for Concept B.' },
        ],
        correctChoice: 'Concept B',
        hint: 'Compare this card against the clues on Mystery A.',
      },
    ],
    takeawayTitle: 'Case uncovered!',
    takeawayText: 'Great detective work matching each pattern to its real identity.',
    remainingContent: lessonContent,
  }
}

function buildStarterDiagram(
  lessonTitle: string,
  lessonContent: RichDoc | null,
  saved: LessonExperience | null,
): InteractiveDiagramExperience {
  if (saved?.kind === 'interactive-diagram') return saved
  const adapted = parseRichDocToExperience(lessonTitle, lessonContent)
  if (adapted?.kind === 'interactive-diagram') return adapted
  const images = extractLessonImages(lessonContent)
  return {
    kind: 'interactive-diagram',
    title: lessonTitle.trim() || 'Interactive Diagram',
    introText: '',
    imageUrl: images[0]?.src ?? '',
    imageAlt: images[0]?.alt || lessonTitle || 'Lesson diagram',
    hotspots: [
      {
        id: 'hotspot-1',
        x: 34,
        y: 42,
        label: 'Part 1',
        category: 'Key Detail',
        description: 'Click on the diagram above to reposition this pin or add more parts.',
      },
    ],
    outroText: '',
    remainingContent: null,
  }
}

function clampPct(value: number): number {
  return Math.max(5, Math.min(95, Math.round(value)))
}

function autoKindLabel(exp: LessonExperience | null): string {
  if (!exp) return 'Classic fallback (lesson too short or empty)'
  if (exp.kind === 'compare-classify') return 'Compare & Classify'
  if (exp.kind === 'interactive-diagram') return 'Interactive Diagram'
  return 'Guided Steps'
}

export function MentorInteractiveLessonEditor({
  lessonId,
  lessonTitle,
  lessonContent,
}: MentorInteractiveLessonEditorProps) {
  const [savedConfig, setSavedConfig] = useState<LessonExperience | null>(() =>
    getLocalExperienceConfig(lessonId),
  )
  const [mode, setMode] = useState<AuthoringMode>(() => {
    const initial = getLocalExperienceConfig(lessonId)
    if (initial?.kind === 'compare-classify') return 'compare-classify'
    if (initial?.kind === 'interactive-diagram') return 'interactive-diagram'
    return 'auto'
  })

  const [compareDraft, setCompareDraft] = useState<CompareClassifyExperience>(() =>
    buildStarterCompare(lessonTitle, lessonContent, savedConfig),
  )
  const [diagramDraft, setDiagramDraft] = useState<InteractiveDiagramExperience>(() =>
    buildStarterDiagram(lessonTitle, lessonContent, savedConfig),
  )
  const [selectedHotspotId, setSelectedHotspotId] = useState<string | null>(
    () => diagramDraft.hotspots[0]?.id ?? null,
  )
  const [repositionHotspotId, setRepositionHotspotId] = useState<string | null>(null)
  const [uploading, setUploading] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [savedToast, setSavedToast] = useState(false)
  const [previewOpen, setPreviewOpen] = useState(false)
  const [previewNonce, setPreviewNonce] = useState(0)

  const diagramFileRef = useRef<HTMLInputElement>(null)
  const embeddedImages = extractLessonImages(lessonContent)
  const autoDetected = parseRichDocToExperience(lessonTitle, lessonContent)

  const switchMode = (next: AuthoringMode) => {
    setErrorMsg(null)
    setSavedToast(false)
    setRepositionHotspotId(null)
    if (next === 'auto') {
      clearLocalExperienceConfig(lessonId)
      setSavedConfig(null)
      setMode('auto')
      return
    }
    if (next === 'compare-classify') {
      setCompareDraft((prev) =>
        savedConfig?.kind === 'compare-classify'
          ? prev
          : buildStarterCompare(lessonTitle, lessonContent, savedConfig),
      )
      setMode('compare-classify')
      return
    }
    const nextDiagram =
      savedConfig?.kind === 'interactive-diagram'
        ? diagramDraft
        : buildStarterDiagram(lessonTitle, lessonContent, savedConfig)
    setDiagramDraft(nextDiagram)
    setSelectedHotspotId(nextDiagram.hotspots[0]?.id ?? null)
    setMode('interactive-diagram')
  }

  const currentDraftExperience = (): LessonExperience | null => {
    if (mode === 'auto') return autoDetected
    if (mode === 'compare-classify') {
      return {
        ...compareDraft,
        title: lessonTitle.trim() || compareDraft.title,
      }
    }
    return {
      ...diagramDraft,
      title: lessonTitle.trim() || diagramDraft.title,
    }
  }

  const handleSave = () => {
    setErrorMsg(null)
    if (mode === 'auto') {
      clearLocalExperienceConfig(lessonId)
      setSavedConfig(null)
      setSavedToast(true)
      return
    }

    if (mode === 'compare-classify') {
      const cleanChoices = compareDraft.choices.map((c) => c.trim()).filter(Boolean)
      if (cleanChoices.length < 2) {
        setErrorMsg('Please provide at least 2 classification labels.')
        return
      }
      if (compareDraft.items.length < 2) {
        setErrorMsg('Please include at least 2 mystery cards.')
        return
      }
      const cleanedItems: CompareClassifyItem[] = compareDraft.items.map((item, idx) => ({
        ...item,
        mysteryLabel: item.mysteryLabel.trim() || `Mystery ${String.fromCharCode(65 + idx)}`,
        revealedTitle: item.correctChoice || cleanChoices[0],
        correctChoice: cleanChoices.includes(item.correctChoice)
          ? item.correctChoice
          : cleanChoices[0],
        clues: item.clues
          .map((clue) => ({ ...clue, text: clue.text.trim() }))
          .filter((clue) => clue.text.length > 0),
        hint:
          item.hint.trim() ||
          'Check the clues carefully and match the behavior to a label.',
      }))
      if (cleanedItems.some((i) => i.clues.length === 0)) {
        setErrorMsg('Every mystery card needs at least 1 clue.')
        return
      }
      const normalized: CompareClassifyExperience = {
        ...compareDraft,
        title: lessonTitle.trim() || compareDraft.title,
        choices: cleanChoices,
        items: cleanedItems,
        takeawayTitle: compareDraft.takeawayTitle.trim() || 'Case uncovered!',
      }
      saveLocalExperienceConfig(lessonId, normalized)
      setCompareDraft(normalized)
      setSavedConfig(normalized)
      setSavedToast(true)
      return
    }

    // interactive-diagram
    if (!diagramDraft.imageUrl.trim()) {
      setErrorMsg('Please choose or upload a diagram image first.')
      return
    }
    const cleanHotspots = diagramDraft.hotspots.map((spot, idx) => ({
      ...spot,
      label: spot.label.trim() || `Part ${idx + 1}`,
      category: spot.category.trim() || 'Key Detail',
      description: spot.description.trim() || 'Inspect this part of the diagram.',
    }))
    if (cleanHotspots.length === 0) {
      setErrorMsg('Click on the diagram image to place at least 1 hotspot pin.')
      return
    }
    const normalizedDiagram: InteractiveDiagramExperience = {
      ...diagramDraft,
      title: lessonTitle.trim() || diagramDraft.title,
      imageUrl: diagramDraft.imageUrl.trim(),
      imageAlt: diagramDraft.imageAlt.trim() || lessonTitle || 'Lesson diagram',
      hotspots: cleanHotspots,
    }
    saveLocalExperienceConfig(lessonId, normalizedDiagram)
    setDiagramDraft(normalizedDiagram)
    setSavedConfig(normalizedDiagram)
    setSavedToast(true)
  }

  const updateChoiceAt = (index: number, nextValue: string) => {
    setSavedToast(false)
    const prevValue = compareDraft.choices[index]
    setCompareDraft((prev) => {
      const nextChoices = prev.choices.map((c, i) => (i === index ? nextValue : c))
      const nextItems = prev.items.map((item) =>
        item.correctChoice === prevValue
          ? { ...item, correctChoice: nextValue, revealedTitle: nextValue }
          : item,
      )
      return { ...prev, choices: nextChoices, items: nextItems }
    })
  }

  const handleDiagramCanvasClick = (e: MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect()
    if (!rect.width || !rect.height) return
    const x = clampPct(((e.clientX - rect.left) / rect.width) * 100)
    const y = clampPct(((e.clientY - rect.top) / rect.height) * 100)
    setSavedToast(false)
    setErrorMsg(null)

    if (repositionHotspotId) {
      setDiagramDraft((prev) => ({
        ...prev,
        hotspots: prev.hotspots.map((h) =>
          h.id === repositionHotspotId ? { ...h, x, y } : h,
        ),
      }))
      setRepositionHotspotId(null)
      return
    }

    const newId = `hotspot-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`
    const nextSpot: DiagramHotspot = {
      id: newId,
      x,
      y,
      label: `Part ${diagramDraft.hotspots.length + 1}`,
      category: 'Key Detail',
      description: '',
    }
    setDiagramDraft((prev) => ({ ...prev, hotspots: [...prev.hotspots, nextSpot] }))
    setSelectedHotspotId(newId)
  }

  const handleImageUpload = async (file: File | undefined) => {
    if (!file) return
    setUploading(true)
    setErrorMsg(null)
    try {
      const url = await uploadLessonImage(file)
      setSavedToast(false)
      setDiagramDraft((prev) => ({
        ...prev,
        imageUrl: url,
        imageAlt: prev.imageAlt || file.name.replace(/\.[^.]+$/, ''),
      }))
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not upload image.')
    } finally {
      setUploading(false)
    }
  }

  const selectedHotspot =
    diagramDraft.hotspots.find((h) => h.id === selectedHotspotId) ?? null

  return (
    <div className="flex flex-col gap-18 rounded-card border border-chip bg-paper p-20">
      {/* Mode selector */}
      <div className="flex flex-wrap items-center justify-between gap-12">
        <div className="flex flex-wrap gap-8" role="group" aria-label="Interactive activity mode">
          {(
            [
              { id: 'auto', label: 'Auto-adapt from lesson content' },
              { id: 'compare-classify', label: 'Compare & Classify' },
              { id: 'interactive-diagram', label: 'Interactive Diagram' },
            ] as const
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              aria-pressed={mode === opt.id}
              onClick={() => switchMode(opt.id)}
              className={`rounded-full border px-14 py-6 text-caption font-medium transition-colors ${
                mode === opt.id
                  ? 'border-flame bg-orange text-paper'
                  : 'border-chip bg-white text-ink hover:border-orange/50'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => {
            setPreviewNonce((n) => n + 1)
            setPreviewOpen(true)
          }}
          className="inline-flex items-center gap-8 rounded-full border border-orange/40 bg-white px-16 py-6 text-caption font-semibold text-flame transition-colors hover:bg-gold/15"
        >
          <Eye className="size-16" />
          Preview as Student
        </button>
      </div>

      {/* Mode 1: Auto-adapt summary */}
      {mode === 'auto' && (
        <div className="rounded-control border border-orange/25 bg-gold/10 px-18 py-14 text-caption text-ink">
          <p className="font-semibold text-flame">Auto-adapt is active (default)</p>
          <p className="mt-4 text-subtle">
            When students toggle <strong>Interactive (Beta)</strong>, Risse will automatically
            adapt your lesson above as:{' '}
            <strong className="text-ink">{autoKindLabel(autoDetected)}</strong>.
          </p>
        </div>
      )}

      {/* Mode 2: Compare & Classify authoring */}
      {mode === 'compare-classify' && (
        <div className="flex flex-col gap-18">
          <div className="grid grid-cols-1 gap-14 md:grid-cols-2">
            <label className="flex flex-col gap-6 text-caption text-subtle">
              Mascot hook prompt
              <textarea
                rows={2}
                value={compareDraft.mascotHook}
                onChange={(e) => {
                  setSavedToast(false)
                  setCompareDraft((p) => ({ ...p, mascotHook: e.target.value }))
                }}
                className="rounded-control border border-chip bg-white p-10 text-caption text-ink outline-none focus:border-orange"
              />
            </label>
            <label className="flex flex-col gap-6 text-caption text-subtle">
              Takeaway summary (shown after solving)
              <textarea
                rows={2}
                value={compareDraft.takeawayText}
                onChange={(e) => {
                  setSavedToast(false)
                  setCompareDraft((p) => ({ ...p, takeawayText: e.target.value }))
                }}
                className="rounded-control border border-chip bg-white p-10 text-caption text-ink outline-none focus:border-orange"
              />
            </label>
          </div>

          {/* Classification labels */}
          <div className="rounded-control border border-chip bg-white p-16">
            <div className="flex items-center justify-between gap-10">
              <p className="text-caption font-bold text-ink">Classification Labels</p>
              <button
                type="button"
                onClick={() => {
                  setSavedToast(false)
                  setCompareDraft((p) => ({
                    ...p,
                    choices: [...p.choices, `Concept ${p.choices.length + 1}`],
                  }))
                }}
                className="inline-flex items-center gap-4 text-caption font-medium text-orange hover:text-flame"
              >
                <Plus className="size-15" /> Add label
              </button>
            </div>
            <div className="mt-10 flex flex-wrap gap-10">
              {compareDraft.choices.map((choice, idx) => (
                <div key={idx} className="flex items-center gap-6 rounded-full border border-chip bg-paper px-12 py-5">
                  <input
                    value={choice}
                    onChange={(e) => updateChoiceAt(idx, e.target.value)}
                    aria-label={`Classification label ${idx + 1}`}
                    className="w-150 bg-transparent text-caption text-ink outline-none"
                  />
                  {compareDraft.choices.length > 2 && (
                    <button
                      type="button"
                      aria-label={`Remove label ${choice}`}
                      onClick={() => {
                        setSavedToast(false)
                        setCompareDraft((p) => {
                          const nextChoices = p.choices.filter((_, i) => i !== idx)
                          return {
                            ...p,
                            choices: nextChoices,
                            items: p.items.map((it) =>
                              it.correctChoice === choice
                                ? {
                                    ...it,
                                    correctChoice: nextChoices[0] ?? '',
                                    revealedTitle: nextChoices[0] ?? '',
                                  }
                                : it,
                            ),
                          }
                        })
                      }}
                      className="text-muted hover:text-flame"
                    >
                      <X className="size-14" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Mystery items */}
          <div className="grid grid-cols-1 gap-14 md:grid-cols-2">
            {compareDraft.items.map((item, itemIdx) => (
              <div
                key={item.id}
                className="flex flex-col gap-12 rounded-control border border-chip bg-white p-16"
              >
                <div className="flex items-center justify-between gap-8">
                  <input
                    value={item.mysteryLabel}
                    aria-label={`Mystery card ${itemIdx + 1} label`}
                    onChange={(e) => {
                      setSavedToast(false)
                      setCompareDraft((p) => ({
                        ...p,
                        items: p.items.map((it) =>
                          it.id === item.id ? { ...it, mysteryLabel: e.target.value } : it,
                        ),
                      }))
                    }}
                    className="w-160 border-b border-chip bg-transparent pb-2 text-body font-bold text-ink outline-none focus:border-orange"
                  />
                  {compareDraft.items.length > 2 && (
                    <button
                      type="button"
                      aria-label={`Remove ${item.mysteryLabel}`}
                      onClick={() => {
                        setSavedToast(false)
                        setCompareDraft((p) => ({
                          ...p,
                          items: p.items.filter((it) => it.id !== item.id),
                        }))
                      }}
                      className="text-muted hover:text-flame"
                    >
                      <Trash2 className="size-16" />
                    </button>
                  )}
                </div>

                <label className="flex items-center justify-between gap-10 text-caption text-subtle">
                  <span>Correct identity</span>
                  <select
                    value={item.correctChoice}
                    onChange={(e) => {
                      const choice = e.target.value
                      setSavedToast(false)
                      setCompareDraft((p) => ({
                        ...p,
                        items: p.items.map((it) =>
                          it.id === item.id
                            ? { ...it, correctChoice: choice, revealedTitle: choice }
                            : it,
                        ),
                      }))
                    }}
                    className="h-32 rounded-full border border-chip bg-paper px-12 text-caption text-ink outline-none focus:border-orange"
                  >
                    {compareDraft.choices.map((c, i) => (
                      <option key={`${c}-${i}`} value={c}>
                        {c || `Label ${i + 1}`}
                      </option>
                    ))}
                  </select>
                </label>

                <div className="flex flex-col gap-8">
                  <div className="flex items-center justify-between">
                    <span className="text-caption font-medium text-subtle">Clues ({item.clues.length})</span>
                    {item.clues.length < 4 && (
                      <button
                        type="button"
                        onClick={() => {
                          setSavedToast(false)
                          setCompareDraft((p) => ({
                            ...p,
                            items: p.items.map((it) =>
                              it.id === item.id
                                ? {
                                    ...it,
                                    clues: [
                                      ...it.clues,
                                      {
                                        id: `${it.id}-clue-${Date.now()}`,
                                        text: '',
                                      },
                                    ],
                                  }
                                : it,
                            ),
                          }))
                        }}
                        className="inline-flex items-center gap-4 text-tiny font-medium text-orange hover:text-flame"
                      >
                        <Plus className="size-13" /> Add clue
                      </button>
                    )}
                  </div>
                  {item.clues.map((clue, clueIdx) => (
                    <div key={clue.id} className="flex items-center gap-6">
                      <span className="text-tiny font-bold text-orange">{clueIdx + 1}.</span>
                      <input
                        value={clue.text}
                        placeholder={`Clue ${clueIdx + 1}`}
                        onChange={(e) => {
                          const val = e.target.value
                          setSavedToast(false)
                          setCompareDraft((p) => ({
                            ...p,
                            items: p.items.map((it) =>
                              it.id === item.id
                                ? {
                                    ...it,
                                    clues: it.clues.map((c) =>
                                      c.id === clue.id ? { ...c, text: val } : c,
                                    ),
                                  }
                                : it,
                            ),
                          }))
                        }}
                        className="h-32 min-w-0 flex-1 rounded-control border border-chip bg-paper px-10 text-caption text-ink outline-none focus:border-orange"
                      />
                      {item.clues.length > 1 && (
                        <button
                          type="button"
                          aria-label="Remove clue"
                          onClick={() => {
                            setSavedToast(false)
                            setCompareDraft((p) => ({
                              ...p,
                              items: p.items.map((it) =>
                                it.id === item.id
                                  ? {
                                      ...it,
                                      clues: it.clues.filter((c) => c.id !== clue.id),
                                    }
                                  : it,
                              ),
                            }))
                          }}
                          className="text-muted hover:text-flame"
                        >
                          <X className="size-14" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>

                <label className="flex flex-col gap-4 text-tiny text-subtle">
                  Gentle hint (if student picks wrong)
                  <input
                    value={item.hint}
                    onChange={(e) => {
                      const val = e.target.value
                      setSavedToast(false)
                      setCompareDraft((p) => ({
                        ...p,
                        items: p.items.map((it) =>
                          it.id === item.id ? { ...it, hint: val } : it,
                        ),
                      }))
                    }}
                    className="h-32 rounded-control border border-chip bg-paper px-10 text-caption text-ink outline-none focus:border-orange"
                  />
                </label>
              </div>
            ))}
          </div>

          <button
            type="button"
            onClick={() => {
              setSavedToast(false)
              const nextIdx = compareDraft.items.length
              const fallbackChoice = compareDraft.choices[nextIdx % compareDraft.choices.length] ?? ''
              setCompareDraft((p) => ({
                ...p,
                items: [
                  ...p.items,
                  {
                    id: `mystery-${Date.now()}`,
                    mysteryLabel: `Mystery ${String.fromCharCode(65 + nextIdx)}`,
                    revealedTitle: fallbackChoice,
                    clues: [
                      { id: `clue-${Date.now()}-1`, text: '' },
                      { id: `clue-${Date.now()}-2`, text: '' },
                    ],
                    correctChoice: fallbackChoice,
                    hint: 'Review the clues on this card carefully.',
                  },
                ],
              }))
            }}
            className="inline-flex w-fit items-center gap-6 rounded-full border border-dashed border-orange/50 px-14 py-6 text-caption font-medium text-flame hover:bg-gold/10"
          >
            <Plus className="size-15" /> Add mystery card
          </button>
        </div>
      )}

      {/* Mode 3: Interactive Diagram authoring */}
      {mode === 'interactive-diagram' && (
        <div className="flex flex-col gap-16">
          <div className="flex flex-wrap items-end gap-12">
            <label className="flex min-w-260 flex-1 flex-col gap-6 text-caption text-subtle">
              Diagram image URL
              <input
                value={diagramDraft.imageUrl}
                placeholder="https://… or upload an image"
                onChange={(e) => {
                  setSavedToast(false)
                  setDiagramDraft((p) => ({ ...p, imageUrl: e.target.value }))
                }}
                className="h-38 rounded-control border border-chip bg-white px-12 text-caption text-ink outline-none focus:border-orange"
              />
            </label>
            <input
              ref={diagramFileRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                void handleImageUpload(e.target.files?.[0])
                e.target.value = ''
              }}
            />
            <button
              type="button"
              disabled={uploading}
              onClick={() => diagramFileRef.current?.click()}
              className="inline-flex h-38 items-center gap-8 rounded-full border border-chip bg-white px-16 text-caption font-medium text-ink hover:border-orange disabled:opacity-50"
            >
              <ImageUp className="size-16 text-orange" />
              {uploading ? 'Uploading…' : 'Upload image'}
            </button>
          </div>

          {embeddedImages.length > 0 && (
            <div className="flex flex-wrap items-center gap-8">
              <span className="text-tiny text-subtle">Images in this lesson:</span>
              {embeddedImages.map((img, i) => (
                <button
                  key={img.src}
                  type="button"
                  onClick={() => {
                    setSavedToast(false)
                    setDiagramDraft((p) => ({
                      ...p,
                      imageUrl: img.src,
                      imageAlt: img.alt || p.imageAlt,
                    }))
                  }}
                  className={`rounded-full border px-10 py-3 text-tiny ${
                    diagramDraft.imageUrl === img.src
                      ? 'border-orange bg-orange/10 font-semibold text-flame'
                      : 'border-chip bg-white text-subtle hover:text-ink'
                  }`}
                >
                  {img.alt || `Lesson image ${i + 1}`}
                </button>
              ))}
            </div>
          )}

          {diagramDraft.imageUrl.trim() ? (
            <div className="grid grid-cols-1 gap-16 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
              <div className="flex flex-col gap-8">
                <p className="text-tiny text-subtle">
                  {repositionHotspotId
                    ? 'Click anywhere on the image to move the selected pin.'
                    : 'Click anywhere on the image to place a new hotspot pin, or click an existing pin to edit it.'}
                </p>
                <div
                  onClick={handleDiagramCanvasClick}
                  className="relative cursor-crosshair overflow-hidden rounded-control border border-chip bg-white p-8"
                >
                  <img
                    src={diagramDraft.imageUrl}
                    alt={diagramDraft.imageAlt || 'Interactive diagram preview'}
                    className="block max-h-360 w-full rounded-control object-contain select-none"
                    draggable={false}
                  />
                  {diagramDraft.hotspots.map((spot, idx) => {
                    const selected = spot.id === selectedHotspotId
                    return (
                      <button
                        key={spot.id}
                        type="button"
                        onClick={(ev) => {
                          ev.stopPropagation()
                          setRepositionHotspotId(null)
                          setSelectedHotspotId(spot.id)
                        }}
                        aria-label={`Select hotspot ${spot.label}`}
                        style={{ left: `${spot.x}%`, top: `${spot.y}%` }}
                        className={`absolute flex size-28 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-white text-tiny font-bold shadow-md transition-transform ${
                          selected
                            ? 'scale-120 bg-flame text-paper ring-4 ring-gold/60'
                            : 'bg-orange text-paper hover:scale-110'
                        }`}
                      >
                        {idx + 1}
                      </button>
                    )
                  })}
                </div>
              </div>

              <div className="rounded-control border border-chip bg-white p-16">
                {selectedHotspot ? (
                  <div className="flex flex-col gap-12">
                    <div className="flex items-center justify-between gap-8">
                      <p className="text-caption font-bold text-ink">
                        Pin #{diagramDraft.hotspots.findIndex((h) => h.id === selectedHotspot.id) + 1}
                      </p>
                      <div className="flex items-center gap-8">
                        <button
                          type="button"
                          onClick={() =>
                            setRepositionHotspotId((curr) =>
                              curr === selectedHotspot.id ? null : selectedHotspot.id,
                            )
                          }
                          className={`inline-flex items-center gap-4 rounded-full border px-10 py-3 text-tiny font-medium ${
                            repositionHotspotId === selectedHotspot.id
                              ? 'border-flame bg-orange text-paper'
                              : 'border-chip bg-paper text-ink hover:border-orange'
                          }`}
                        >
                          <Crosshair className="size-12" />
                          {repositionHotspotId === selectedHotspot.id ? 'Click image…' : 'Move'}
                        </button>
                        <button
                          type="button"
                          aria-label="Delete selected pin"
                          onClick={() => {
                            setSavedToast(false)
                            setDiagramDraft((p) => {
                              const next = p.hotspots.filter((h) => h.id !== selectedHotspot.id)
                              setSelectedHotspotId(next[0]?.id ?? null)
                              return { ...p, hotspots: next }
                            })
                          }}
                          className="text-muted hover:text-flame"
                        >
                          <Trash2 className="size-16" />
                        </button>
                      </div>
                    </div>

                    <label className="flex flex-col gap-4 text-tiny text-subtle">
                      Part / Label name
                      <input
                        value={selectedHotspot.label}
                        onChange={(e) => {
                          const val = e.target.value
                          setSavedToast(false)
                          setDiagramDraft((p) => ({
                            ...p,
                            hotspots: p.hotspots.map((h) =>
                              h.id === selectedHotspot.id ? { ...h, label: val } : h,
                            ),
                          }))
                        }}
                        className="h-34 rounded-control border border-chip bg-paper px-10 text-caption text-ink outline-none focus:border-orange"
                      />
                    </label>

                    <label className="flex flex-col gap-4 text-tiny text-subtle">
                      Category pill
                      <input
                        value={selectedHotspot.category}
                        onChange={(e) => {
                          const val = e.target.value
                          setSavedToast(false)
                          setDiagramDraft((p) => ({
                            ...p,
                            hotspots: p.hotspots.map((h) =>
                              h.id === selectedHotspot.id ? { ...h, category: val } : h,
                            ),
                          }))
                        }}
                        className="h-34 rounded-control border border-chip bg-paper px-10 text-caption text-ink outline-none focus:border-orange"
                      />
                    </label>

                    <label className="flex flex-col gap-4 text-tiny text-subtle">
                      Description
                      <textarea
                        rows={3}
                        value={selectedHotspot.description}
                        onChange={(e) => {
                          const val = e.target.value
                          setSavedToast(false)
                          setDiagramDraft((p) => ({
                            ...p,
                            hotspots: p.hotspots.map((h) =>
                              h.id === selectedHotspot.id ? { ...h, description: val } : h,
                            ),
                          }))
                        }}
                        className="rounded-control border border-chip bg-paper p-10 text-caption text-ink outline-none focus:border-orange"
                      />
                    </label>

                    <div className="grid grid-cols-2 gap-10">
                      <label className="flex flex-col gap-4 text-tiny text-subtle">
                        X (%)
                        <input
                          type="number"
                          min={5}
                          max={95}
                          value={selectedHotspot.x}
                          onChange={(e) => {
                            const val = clampPct(Number(e.target.value) || 50)
                            setSavedToast(false)
                            setDiagramDraft((p) => ({
                              ...p,
                              hotspots: p.hotspots.map((h) =>
                                h.id === selectedHotspot.id ? { ...h, x: val } : h,
                              ),
                            }))
                          }}
                          className="h-32 rounded-control border border-chip bg-paper px-10 text-caption text-ink outline-none focus:border-orange"
                        />
                      </label>
                      <label className="flex flex-col gap-4 text-tiny text-subtle">
                        Y (%)
                        <input
                          type="number"
                          min={5}
                          max={95}
                          value={selectedHotspot.y}
                          onChange={(e) => {
                            const val = clampPct(Number(e.target.value) || 50)
                            setSavedToast(false)
                            setDiagramDraft((p) => ({
                              ...p,
                              hotspots: p.hotspots.map((h) =>
                                h.id === selectedHotspot.id ? { ...h, y: val } : h,
                              ),
                            }))
                          }}
                          className="h-32 rounded-control border border-chip bg-paper px-10 text-caption text-ink outline-none focus:border-orange"
                        />
                      </label>
                    </div>
                  </div>
                ) : (
                  <p className="text-caption text-subtle">
                    Click on the diagram image to place a hotspot pin, then edit its name and notes here.
                  </p>
                )}
              </div>
            </div>
          ) : (
            <p className="rounded-control border border-dashed border-chip bg-white px-16 py-20 text-caption text-subtle">
              Paste an image URL or upload an image above to start placing interactive hotspot pins.
            </p>
          )}
        </div>
      )}

      {/* Save / Reset / Status bar */}
      <div className="flex flex-wrap items-center justify-between gap-12 border-t border-chip pt-14">
        <div className="flex items-center gap-12">
          {errorMsg ? (
            <p role="alert" className="text-caption text-flame">
              {errorMsg}
            </p>
          ) : savedToast ? (
            <p role="status" className="inline-flex items-center gap-6 text-caption font-medium text-orange">
              <Check className="size-15" /> Saved for Interactive (Beta) mode on this browser.
            </p>
          ) : (
            <p className="text-tiny text-subtle">
              Saved locally per lesson (`localStorage`) — no schema changes.
            </p>
          )}
        </div>

        <div className="flex items-center gap-10">
          {(mode !== 'auto' || savedConfig) && (
            <button
              type="button"
              onClick={() => switchMode('auto')}
              className="inline-flex items-center gap-6 rounded-full border border-chip bg-white px-14 py-7 text-caption text-subtle hover:border-orange/40 hover:text-ink"
            >
              <RotateCcw className="size-14" />
              Reset to Auto-adapt
            </button>
          )}
          <button
            type="button"
            onClick={handleSave}
            className="inline-flex items-center gap-8 rounded-full bg-orange px-18 py-7 text-caption font-semibold text-paper transition-colors hover:bg-flame"
          >
            <Save className="size-15" />
            Save Interactive Config
          </button>
        </div>
      </div>

      {/* Live Student Preview modal */}
      {previewOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Student preview for ${lessonTitle}`}
          className="fixed inset-0 z-50 flex items-center justify-center bg-night/55 p-32"
        >
          <div className="flex max-h-full w-full max-w-1020 flex-col overflow-hidden rounded-panel bg-paper shadow-card">
            <div className="flex items-center justify-between border-b border-chip bg-gold/10 px-28 py-16">
              <div className="flex items-center gap-10">
                <Sparkles className="size-20 text-orange" />
                <div>
                  <p className="text-tiny font-semibold text-flame uppercase">Student Preview</p>
                  <p className="text-body font-bold text-ink">{lessonTitle || 'Untitled lesson'}</p>
                </div>
              </div>
              <button
                type="button"
                aria-label="Close student preview"
                onClick={() => setPreviewOpen(false)}
                className="flex size-36 items-center justify-center rounded-full bg-white text-ink hover:bg-chip/60"
              >
                <X className="size-18" />
              </button>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto p-28">
              <ExperimentalLessonView
                key={`preview-${lessonId}-${previewNonce}`}
                lesson={{ id: `${lessonId}-preview`, title: lessonTitle, content: lessonContent }}
                userId="mentor-preview"
                overrideExperience={currentDraftExperience()}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
