import { FlaskConical, RotateCcw } from 'lucide-react'
import { useMemo } from 'react'
import { RichTextView } from '../components/RichTextEditor'
import { CompareClassifyEngine } from './CompareClassifyEngine'
import { GuidedRevealEngine } from './GuidedRevealEngine'
import { InteractiveDiagramEngine } from './InteractiveDiagramEngine'
import { resolveLessonExperience } from './resolveLessonExperience'
import type { LessonExperience, RichDoc } from './types'
import { useExperimentalProgress } from './useExperimentalProgress'

interface ExperimentalLessonViewProps {
  lesson: {
    id: string
    title: string
    content: RichDoc | null
  }
  userId: string
}

function modeLabel(kind: LessonExperience['kind']): string {
  if (kind === 'compare-classify') return 'Compare & Classify'
  if (kind === 'interactive-diagram') return 'Visual Explorer'
  return 'Guided Steps'
}

export function ExperimentalLessonView({ lesson, userId }: ExperimentalLessonViewProps) {
  const experience = useMemo(() => resolveLessonExperience(lesson), [lesson])
  const {
    progress,
    markStarted,
    revealClue,
    setClassification,
    markSolved,
    inspectHotspot,
    revealSection,
    revealAllSections,
    resetProgress,
  } = useExperimentalProgress(userId, lesson.id)

  if (!experience) {
    return (
      <div className="flex flex-col gap-20">
        <div className="inline-flex w-fit items-center gap-8 rounded-full border border-chip bg-gold/10 px-14 py-6 text-caption text-subtle">
          <FlaskConical className="size-15 text-orange" />
          Showing classic view — this lesson is concise enough to read directly.
        </div>
        {lesson.content && <RichTextView key={lesson.id} value={lesson.content} />}
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-20">
      <div className="flex flex-wrap items-center justify-between gap-12">
        <span className="inline-flex items-center gap-8 rounded-full border border-orange/30 bg-gold/15 px-14 py-5 text-tiny font-semibold text-flame">
          <FlaskConical className="size-14" />
          Interactive Beta · {modeLabel(experience.kind)}
        </span>
        <button
          type="button"
          onClick={resetProgress}
          className="inline-flex items-center gap-6 rounded-full border border-chip bg-white px-12 py-5 text-tiny font-medium text-subtle transition-colors hover:border-orange/40 hover:text-ink"
        >
          <RotateCcw className="size-13" />
          Reset interaction
        </button>
      </div>

      {experience.kind === 'compare-classify' && (
        <CompareClassifyEngine
          experience={experience}
          progress={progress}
          onStart={markStarted}
          onRevealClue={revealClue}
          onClassify={setClassification}
          onSolve={markSolved}
        />
      )}

      {experience.kind === 'interactive-diagram' && (
        <InteractiveDiagramEngine
          experience={experience}
          progress={progress}
          onInspectHotspot={inspectHotspot}
        />
      )}

      {experience.kind === 'guided-reveal' && (
        <GuidedRevealEngine
          experience={experience}
          progress={progress}
          onRevealSection={revealSection}
          onRevealAll={revealAllSections}
        />
      )}
    </div>
  )
}
