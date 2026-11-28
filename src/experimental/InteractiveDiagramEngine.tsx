import { Check, ChevronLeft, ChevronRight, MapPin } from 'lucide-react'
import { useState } from 'react'
import mascot from '../assets/figma/mascot.webp'
import { RichTextView } from '../components/RichTextEditor'
import type {
  ExperimentalProgressState,
  InteractiveDiagramExperience,
} from './types'

interface InteractiveDiagramEngineProps {
  experience: InteractiveDiagramExperience
  progress: ExperimentalProgressState
  onInspectHotspot: (hotspotId: string) => void
}

export function InteractiveDiagramEngine({
  experience,
  progress,
  onInspectHotspot,
}: InteractiveDiagramEngineProps) {
  const [selectedId, setSelectedId] = useState<string | null>(
    () => progress.inspectedHotspots[progress.inspectedHotspots.length - 1] ?? null,
  )

  const inspectedSet = new Set(progress.inspectedHotspots)
  const inspectedCount = experience.hotspots.filter((h) => inspectedSet.has(h.id)).length
  const allExplored = inspectedCount === experience.hotspots.length

  const selectedIndex = experience.hotspots.findIndex((h) => h.id === selectedId)
  const selectedHotspot = selectedIndex >= 0 ? experience.hotspots[selectedIndex] : null

  const selectHotspot = (id: string) => {
    setSelectedId(id)
    onInspectHotspot(id)
  }

  const stepHotspot = (delta: number) => {
    if (experience.hotspots.length === 0) return
    const nextIdx =
      selectedIndex < 0
        ? 0
        : (selectedIndex + delta + experience.hotspots.length) % experience.hotspots.length
    selectHotspot(experience.hotspots[nextIdx].id)
  }

  return (
    <div className="flex max-w-940 flex-col gap-24">
      {experience.introText && (
        <div className="whitespace-pre-line text-body leading-[1.6] text-ink">
          {experience.introText}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-12">
        <p className="flex items-center gap-8 text-caption font-medium text-subtle">
          <MapPin className="size-17 text-orange" />
          Explore the interactive visual by clicking each pin
        </p>
        <span
          className={`rounded-full px-14 py-5 text-label font-semibold ${
            allExplored
              ? 'border border-orange/35 bg-gold/20 text-flame'
              : 'border border-chip bg-white text-subtle'
          }`}
        >
          {inspectedCount} / {experience.hotspots.length} explored
        </span>
      </div>

      {/* Centered interactive diagram canvas */}
      <div className="mx-auto w-full max-w-820 rounded-card border border-chip bg-white p-16 shadow-card">
        <div className="relative mx-auto w-full overflow-visible rounded-control bg-paper">
          <img
            src={experience.imageUrl}
            alt={experience.imageAlt}
            className="block max-h-520 w-full rounded-control object-contain"
          />

          {experience.hotspots.map((hotspot, idx) => {
            const isVisited = inspectedSet.has(hotspot.id)
            const isSelected = hotspot.id === selectedId

            return (
              <button
                key={hotspot.id}
                type="button"
                onClick={() => selectHotspot(hotspot.id)}
                aria-label={`Inspect ${hotspot.label}`}
                aria-pressed={isSelected}
                style={{ left: `${hotspot.x}%`, top: `${hotspot.y}%` }}
                className={`group absolute z-10 flex size-34 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 text-label font-bold shadow-md transition-transform focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange ${
                  isSelected
                    ? 'z-20 scale-115 border-white bg-flame text-paper ring-4 ring-gold/60'
                    : isVisited
                      ? 'border-white bg-indigo text-paper hover:scale-105'
                      : 'border-white bg-orange text-paper hover:scale-105'
                }`}
              >
                {!isVisited && !isSelected && (
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute -inset-4 rounded-full border-2 border-orange/60 motion-safe:animate-ping"
                  />
                )}
                {isVisited && !isSelected ? <Check className="size-16" /> : idx + 1}

                {/* Hover / focus label tooltip */}
                <span className="pointer-events-none absolute bottom-full left-1/2 mb-8 -translate-x-1/2 whitespace-nowrap rounded-full bg-night/90 px-10 py-4 text-tiny font-medium text-paper opacity-0 shadow-sm transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
                  {hotspot.label}
                </span>
              </button>
            )
          })}
        </div>

        {/* Focused info card */}
        <div className="mt-16 rounded-control border border-orange/25 bg-gold/10 p-18">
          {selectedHotspot ? (
            <div className="flex flex-col gap-10">
              <div className="flex flex-wrap items-center justify-between gap-10">
                <div className="flex flex-wrap items-center gap-10">
                  <span className="rounded-full bg-periwinkle/15 px-12 py-3 text-tiny font-semibold text-indigo">
                    {selectedHotspot.category}
                  </span>
                  <h3 className="text-heading font-bold text-ink">
                    {selectedHotspot.label}
                  </h3>
                </div>
                <div className="flex items-center gap-6">
                  <button
                    type="button"
                    onClick={() => stepHotspot(-1)}
                    aria-label="Previous hotspot"
                    className="flex size-32 items-center justify-center rounded-full border border-chip bg-white text-ink transition-colors hover:bg-chip/40"
                  >
                    <ChevronLeft className="size-16" />
                  </button>
                  <button
                    type="button"
                    onClick={() => stepHotspot(1)}
                    aria-label="Next hotspot"
                    className="flex size-32 items-center justify-center rounded-full border border-chip bg-white text-ink transition-colors hover:bg-chip/40"
                  >
                    <ChevronRight className="size-16" />
                  </button>
                </div>
              </div>
              <p className="text-body leading-[1.55] text-ink">
                {selectedHotspot.description}
              </p>
            </div>
          ) : (
            <div className="flex items-center gap-14">
              <img src={mascot} alt="" className="size-44 shrink-0 rounded-full bg-white p-4" />
              <p className="text-body text-ink">
                Tap any pulsing pin on the diagram above to inspect its role and details.
              </p>
            </div>
          )}
        </div>
      </div>

      {experience.outroText && (
        <p className="text-body leading-[1.6] text-ink">{experience.outroText}</p>
      )}

      {experience.remainingContent && (
        <RichTextView value={experience.remainingContent} />
      )}
    </div>
  )
}
