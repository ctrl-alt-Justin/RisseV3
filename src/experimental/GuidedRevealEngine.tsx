import { CheckCircle2, ChevronRight, LockOpen, Sparkles } from 'lucide-react'
import mascot from '../assets/figma/mascot.webp'
import { RichTextView } from '../components/RichTextEditor'
import type {
  ExperimentalProgressState,
  GuidedRevealExperience,
} from './types'

interface GuidedRevealEngineProps {
  experience: GuidedRevealExperience
  progress: ExperimentalProgressState
  onRevealSection: (sectionId: string) => void
  onRevealAll: (sectionIds: string[]) => void
}

export function GuidedRevealEngine({
  experience,
  progress,
  onRevealSection,
  onRevealAll,
}: GuidedRevealEngineProps) {
  const firstId = experience.sections[0]?.id
  const revealedSet = new Set(progress.revealedSections)
  if (firstId) revealedSet.add(firstId)

  const revealedCount = experience.sections.filter((s) => revealedSet.has(s.id)).length
  const allRevealed = revealedCount === experience.sections.length
  const allIds = experience.sections.map((s) => s.id)

  return (
    <div className="flex max-w-880 flex-col gap-20">
      {/* Mascot intro bar */}
      <div className="flex flex-wrap items-center justify-between gap-14 rounded-card border border-orange/25 bg-gold/10 px-20 py-14">
        <div className="flex min-w-0 flex-1 items-center gap-14">
          <img src={mascot} alt="Risse mascot" className="size-48 shrink-0 rounded-full bg-white p-4" />
          <p className="text-body leading-[1.45] text-ink">{experience.mascotIntro}</p>
        </div>
        <div className="flex shrink-0 items-center gap-10">
          <span className="rounded-full bg-white px-12 py-4 text-label font-medium text-subtle">
            {revealedCount} / {experience.sections.length} uncovered
          </span>
          {!allRevealed && (
            <button
              type="button"
              onClick={() => onRevealAll(allIds)}
              className="rounded-full border border-orange/35 bg-white px-14 py-5 text-caption font-medium text-flame transition-colors hover:bg-orange/10"
            >
              Reveal all
            </button>
          )}
        </div>
      </div>

      {/* Progressive step cards */}
      <div className="flex flex-col gap-16">
        {experience.sections.map((section, idx) => {
          const isRevealed = revealedSet.has(section.id)
          const nextSection = experience.sections[idx + 1]
          const nextUnrevealed = nextSection && !revealedSet.has(nextSection.id)

          if (!isRevealed) {
            return (
              <button
                key={section.id}
                type="button"
                onClick={() => onRevealSection(section.id)}
                className="flex w-full items-center justify-between gap-16 rounded-card border-2 border-dashed border-orange/40 bg-gold/6 px-22 py-18 text-left transition-colors hover:border-orange hover:bg-gold/15 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange"
              >
                <div className="min-w-0">
                  <p className="text-caption font-bold text-orange">
                    Step {idx + 1}: {section.title}
                  </p>
                  <p className="mt-4 truncate text-caption text-subtle">
                    {section.summary}
                  </p>
                </div>
                <span className="inline-flex shrink-0 items-center gap-6 rounded-full bg-white px-14 py-6 text-caption font-semibold text-flame shadow-sm">
                  <LockOpen className="size-15" />
                  Uncover
                </span>
              </button>
            )
          }

          return (
            <section
              key={section.id}
              className="rounded-card border border-chip bg-white p-24 shadow-card"
            >
              <div className="mb-12 flex items-center justify-between gap-10">
                <span className="inline-flex items-center gap-6 rounded-full bg-orange/12 px-12 py-3 text-tiny font-semibold text-flame">
                  <CheckCircle2 className="size-14" />
                  Step {idx + 1} of {experience.sections.length}
                </span>
              </div>

              <RichTextView value={section.bodyDoc} />

              {nextUnrevealed && (
                <div className="mt-18 flex justify-end border-t border-chip pt-14">
                  <button
                    type="button"
                    onClick={() => onRevealSection(nextSection.id)}
                    className="inline-flex items-center gap-8 rounded-full bg-orange px-20 py-8 text-caption font-semibold text-paper transition-colors hover:bg-flame focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange"
                  >
                    Continue: {nextSection.title}
                    <ChevronRight className="size-16" />
                  </button>
                </div>
              )}
            </section>
          )
        })}
      </div>

      {allRevealed && (
        <div className="flex items-center gap-12 rounded-card border border-dashed border-orange/50 bg-gold/10 px-20 py-14 text-body text-ink">
          <Sparkles className="size-20 shrink-0 text-orange" />
          <span>All sections uncovered! Ready to review or mark this lesson complete below.</span>
        </div>
      )}
    </div>
  )
}
