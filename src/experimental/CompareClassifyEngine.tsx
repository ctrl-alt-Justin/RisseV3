import { Check, ChevronDown, ChevronUp, Lightbulb, Search, Sparkles } from 'lucide-react'
import { useState } from 'react'
import mascot from '../assets/figma/mascot.webp'
import { RichTextView } from '../components/RichTextEditor'
import type {
  CompareClassifyExperience,
  ExperimentalProgressState,
} from './types'

interface CompareClassifyEngineProps {
  experience: CompareClassifyExperience
  progress: ExperimentalProgressState
  onStart: () => void
  onRevealClue: (clueId: string) => void
  onClassify: (itemId: string, choice: string) => void
  onSolve: () => void
}

export function CompareClassifyEngine({
  experience,
  progress,
  onStart,
  onRevealClue,
  onClassify,
  onSolve,
}: CompareClassifyEngineProps) {
  const [checkedWrongIds, setCheckedWrongIds] = useState<string[]>([])
  const [activeClueByItem, setActiveClueByItem] = useState<Record<string, string>>({})
  const [showReview, setShowReview] = useState(false)

  const revealedSet = new Set(progress.revealedClues)
  const totalClues = experience.items.reduce((sum, item) => sum + item.clues.length, 0)
  const revealedCount = experience.items.reduce(
    (sum, item) => sum + item.clues.filter((c) => revealedSet.has(c.id)).length,
    0,
  )

  const allClassified = experience.items.every(
    (item) => typeof progress.classifications[item.id] === 'string' && progress.classifications[item.id].length > 0,
  )

  const handleCheckAnswers = () => {
    const wrong = experience.items
      .filter((item) => progress.classifications[item.id] !== item.correctChoice)
      .map((item) => item.id)
    if (wrong.length === 0) {
      setCheckedWrongIds([])
      onSolve()
      return
    }
    setCheckedWrongIds(wrong)
  }

  const handleSelectChoice = (itemId: string, choice: string) => {
    setCheckedWrongIds((prev) => prev.filter((id) => id !== itemId))
    onClassify(itemId, choice)
  }

  // Stage 1: Hook
  if (!progress.started && !progress.solved) {
    return (
      <div className="flex max-w-880 flex-col gap-24">
        {experience.introText && (
          <div className="whitespace-pre-line text-body leading-[1.6] text-ink">
            {experience.introText}
          </div>
        )}

        <div className="relative overflow-hidden rounded-card border border-orange/25 bg-gradient-to-br from-gold/15 via-paper to-orange/8 p-28 shadow-card">
          <div className="flex flex-col items-start gap-20 sm:flex-row sm:items-center">
            <img
              src={mascot}
              alt="Risse mascot"
              className="size-88 shrink-0 rounded-full bg-white/80 p-8 shadow-sm"
            />
            <div className="flex flex-1 flex-col items-start gap-16">
              <div className="rounded-control border border-gold/40 bg-white/95 px-20 py-14 shadow-sm">
                <p className="text-caption font-semibold tracking-wide text-orange uppercase">
                  Discovery Challenge
                </p>
                <p className="mt-6 text-body leading-[1.5] text-ink">
                  {experience.mascotHook}
                </p>
              </div>

              <button
                type="button"
                onClick={onStart}
                className="inline-flex h-44 items-center gap-10 rounded-full bg-orange px-24 text-body font-semibold text-paper shadow-sm transition-colors hover:bg-flame focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange"
              >
                <Search className="size-18" />
                Begin Investigation
              </button>
            </div>
          </div>
        </div>
      </div>
    )
  }

  // Stage 3: Case Uncovered
  if (progress.solved) {
    return (
      <div className="flex max-w-920 flex-col gap-28">
        <div className="rounded-card border-2 border-dashed border-orange/55 bg-gold/10 p-24">
          <div className="flex flex-col items-start gap-18 sm:flex-row sm:items-center">
            <img
              src={mascot}
              alt="Risse mascot"
              className="size-64 shrink-0 rounded-full bg-white p-6 shadow-sm"
            />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center justify-between gap-10">
                <p className="flex items-center gap-8 text-heading font-bold text-ink">
                  <Sparkles className="size-22 text-orange" />
                  {experience.takeawayTitle}
                </p>
                <button
                  type="button"
                  onClick={() => setShowReview((v) => !v)}
                  className="inline-flex items-center gap-6 rounded-full border border-orange/35 bg-white px-14 py-6 text-caption text-ink transition-colors hover:bg-orange/10"
                >
                  {showReview ? 'Hide clues' : 'Review clues'}
                  {showReview ? <ChevronUp className="size-15" /> : <ChevronDown className="size-15" />}
                </button>
              </div>

              <div className="mt-12 flex flex-wrap gap-10">
                {experience.items.map((item) => (
                  <span
                    key={item.id}
                    className="inline-flex items-center gap-6 rounded-full border border-orange/30 bg-white px-14 py-5 text-caption text-ink"
                  >
                    <Check className="size-14 text-orange" />
                    <span className="text-subtle">{item.mysteryLabel}:</span>
                    <strong className="text-flame">{item.revealedTitle}</strong>
                  </span>
                ))}
              </div>

              <p className="mt-12 text-body leading-[1.55] text-ink">
                {experience.takeawayText}
              </p>
            </div>
          </div>

          {showReview && (
            <div className="mt-18 grid grid-cols-1 gap-14 border-t border-orange/25 pt-18 md:grid-cols-2">
              {experience.items.map((item) => (
                <div key={item.id} className="rounded-control bg-white/90 p-16">
                  <p className="text-caption font-bold text-flame">
                    {item.mysteryLabel} — {item.revealedTitle}
                  </p>
                  <ul className="mt-8 flex flex-col gap-6 text-caption text-ink">
                    {item.clues.map((clue, idx) => (
                      <li key={clue.id}>
                        <span className="font-semibold text-orange">Clue {idx + 1}:</span> {clue.text}
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          )}
        </div>

        {experience.remainingContent && (
          <div className="pt-4">
            <RichTextView value={experience.remainingContent} />
          </div>
        )}
      </div>
    )
  }

  // Stage 2: Investigate
  return (
    <div className="flex max-w-960 flex-col gap-22">
      {experience.introText && (
        <div className="whitespace-pre-line text-body leading-[1.6] text-ink">
          {experience.introText}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-12 rounded-control border border-chip bg-gold/10 px-18 py-12">
        <div className="flex items-center gap-12">
          <img src={mascot} alt="" className="size-36 shrink-0 rounded-full bg-white p-3" />
          <p className="text-caption text-ink">
            Tap each pulsing signal node to uncover clues, then classify every card.
          </p>
        </div>
        <span className="rounded-full bg-white px-12 py-4 text-label font-medium text-subtle">
          {revealedCount} / {totalClues} clues inspected
        </span>
      </div>

      <div className="grid grid-cols-1 gap-20 md:grid-cols-2">
        {experience.items.map((item) => {
          const itemRevealed = item.clues.filter((c) => revealedSet.has(c.id))
          const firstUnvisitedIndex = item.clues.findIndex((c) => !revealedSet.has(c.id))
          const activeId =
            activeClueByItem[item.id] ??
            itemRevealed[itemRevealed.length - 1]?.id ??
            null
          const activeClue = item.clues.find((c) => c.id === activeId)
          const selectedChoice = progress.classifications[item.id] ?? ''
          const showHint = checkedWrongIds.includes(item.id)

          return (
            <section
              key={item.id}
              aria-label={item.mysteryLabel}
              className="flex flex-col justify-between gap-18 rounded-card border border-chip bg-white p-22 shadow-card"
            >
              <div className="flex flex-col gap-16">
                <div className="flex items-center justify-between gap-10">
                  <h3 className="text-heading font-bold text-ink">{item.mysteryLabel}</h3>
                  <span className="rounded-full bg-chip/50 px-10 py-3 text-tiny font-medium text-subtle">
                    {itemRevealed.length} / {item.clues.length} clues
                  </span>
                </div>

                {item.imageUrl && (
                  <img
                    src={item.imageUrl}
                    alt={item.mysteryLabel}
                    className="max-h-180 w-full rounded-control object-contain bg-paper"
                  />
                )}

                {/* Clickable signal node rail (o — o — o) */}
                <div className="flex items-center px-6 py-8" role="group" aria-label={`Clue nodes for ${item.mysteryLabel}`}>
                  {item.clues.map((clue, idx) => {
                    const isVisited = revealedSet.has(clue.id)
                    const isActive = clue.id === activeId
                    const isNextPrompt = idx === firstUnvisitedIndex

                    return (
                      <div key={clue.id} className="flex flex-1 items-center last:flex-none">
                        <button
                          type="button"
                          onClick={() => {
                            onRevealClue(clue.id)
                            setActiveClueByItem((prev) => ({ ...prev, [item.id]: clue.id }))
                          }}
                          aria-label={`Inspect clue ${idx + 1} for ${item.mysteryLabel}`}
                          aria-pressed={isActive}
                          className={`relative flex size-34 shrink-0 items-center justify-center rounded-full border-2 text-label font-bold transition-transform focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange ${
                            isActive
                              ? 'scale-110 border-flame bg-orange text-paper shadow-sm'
                              : isVisited
                                ? 'border-orange bg-orange/15 text-flame hover:bg-orange/25'
                                : 'border-orange/60 bg-white text-orange hover:border-flame hover:bg-gold/15'
                          }`}
                        >
                          {isNextPrompt && (
                            <span
                              aria-hidden="true"
                              className="pointer-events-none absolute -inset-4 rounded-full border-2 border-orange/50 motion-safe:animate-ping"
                            />
                          )}
                          {idx + 1}
                        </button>
                        {idx < item.clues.length - 1 && (
                          <div
                            aria-hidden="true"
                            className={`h-2 flex-1 transition-colors ${
                              isVisited ? 'bg-orange/50' : 'border-t-2 border-dashed border-chip'
                            }`}
                          />
                        )}
                      </div>
                    )
                  })}
                </div>

                {/* Revealed clues area */}
                <div className="min-h-110 rounded-control border border-chip/80 bg-paper p-14">
                  {itemRevealed.length === 0 ? (
                    <p className="text-caption text-subtle">
                      Tap node <strong>1</strong> above to inspect your first clue.
                    </p>
                  ) : (
                    <ul className="flex flex-col gap-8">
                      {itemRevealed.map((clue) => {
                        const clueNumber = item.clues.findIndex((c) => c.id === clue.id) + 1
                        const highlighted = activeClue?.id === clue.id
                        return (
                          <li
                            key={clue.id}
                            className={`rounded-control px-10 py-6 text-caption leading-[1.45] transition-colors ${
                              highlighted
                                ? 'border border-orange/30 bg-gold/12 text-ink'
                                : 'text-subtle'
                            }`}
                          >
                            <span className="font-bold text-orange">Clue {clueNumber}: </span>
                            {clue.text}
                          </li>
                        )
                      })}
                    </ul>
                  )}
                </div>
              </div>

              {/* Classification toggle buttons */}
              <div className="flex flex-col gap-10 border-t border-chip pt-14">
                <p className="text-label font-medium text-subtle">
                  Which identity fits {item.mysteryLabel}?
                </p>
                <div className="flex flex-wrap gap-8">
                  {experience.choices.map((choice) => {
                    const selected = selectedChoice === choice
                    return (
                      <button
                        key={choice}
                        type="button"
                        aria-pressed={selected}
                        onClick={() => handleSelectChoice(item.id, choice)}
                        className={`rounded-full border px-16 py-8 text-caption font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange ${
                          selected
                            ? 'border-flame bg-orange text-paper shadow-sm'
                            : 'border-chip bg-paper text-ink hover:border-orange/50 hover:bg-gold/10'
                        }`}
                      >
                        {choice}
                      </button>
                    )
                  })}
                </div>

                {showHint && (
                  <div
                    role="status"
                    className="mt-4 flex items-start gap-8 rounded-control border border-gold bg-gold/15 px-12 py-10 text-caption text-ink"
                  >
                    <Lightbulb className="mt-2 size-16 shrink-0 text-orange" />
                    <span>{item.hint}</span>
                  </div>
                )}
              </div>
            </section>
          )
        })}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-12">
        <p className="text-caption text-subtle">
          {allClassified
            ? 'Ready to verify your classifications!'
            : 'Inspect the clues and pick an identity for every card.'}
        </p>
        <button
          type="button"
          disabled={!allClassified}
          onClick={handleCheckAnswers}
          className="inline-flex h-44 items-center gap-8 rounded-full bg-orange px-24 text-body font-semibold text-paper transition-colors hover:bg-flame disabled:cursor-not-allowed disabled:opacity-45 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange"
        >
          <Sparkles className="size-18" />
          Reveal the Identities
        </button>
      </div>
    </div>
  )
}
