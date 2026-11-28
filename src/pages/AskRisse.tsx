import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import backIcon from '../assets/figma/lg-back.svg'
import attachIcon from '../assets/figma/icon-attach.svg'
import sendIcon from '../assets/figma/icon-send.svg'
import { ProjectPicker } from '../components/ProjectPicker'
import { RisseChat } from '../components/RisseChat'
import { useRisseTransition } from '../components/risseTransition'
import { AttachmentStatus, TutorModePicker } from '../components/TutorControls'
import { IconButton } from '../components/ui'
import { useCreateLog, useProfile } from '../data/queries'
import { tutorDraft, useTutorAttachment } from '../data/tutor'
import { firstName } from '../lib/format'
import { MAX_QUESTION, type TutorDraft, type TutorMode, type TutorTurn } from '../lib/tutorProtocol'

/** LOGS_0 — "Ask Risse": the start screen for a new log. */
export function AskRisse() {
  const navigate = useNavigate()
  const location = useLocation()
  const { closeAskRisse, isTransitioning } = useRisseTransition()
  const fromMascot = Boolean((location.state as { fromMascot?: boolean } | null)?.fromMascot)
  const inputRef = useRef<HTMLTextAreaElement>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const [question, setQuestion] = useState('')
  const [isLog, setIsLog] = useState(true)
  const [project, setProject] = useState('')
  const [notice, setNotice] = useState<string | null>(null)
  const [mode, setMode] = useState<TutorMode>('socratic')
  const [initialDraft, setInitialDraft] = useState<TutorDraft>()
  const [turns, setTurns] = useState<TutorTurn[]>([])
  const attachment = useTutorAttachment()

  const profile = useProfile()
  const createLog = useCreateLog()
  const name = firstName(profile.data?.full_name)

  useEffect(() => {
    inputRef.current?.focus()
  }, [])

  const submit = (e?: FormEvent) => {
    e?.preventDefault()
    const draft = tutorDraft(question, attachment.file)
    if (!draft || createLog.isPending || attachment.reading) return
    if (!isLog) {
      setInitialDraft(draft)
      return
    }
    setNotice(null)
    createLog.mutate(
      { question: draft.question, projectId: project || null },
      {
        onSuccess: (log) => navigate(`/notebooks/logs/${log.id}`, { replace: true, state: { draft, mode } }),
        onError: (err) => setNotice(`Couldn’t save: ${err.message}`),
      },
    )
  }

  if (initialDraft) return (
    <div className="flex h-full min-h-0 flex-col gap-20 pt-30 pb-24">
      <header className="flex items-center gap-18">
        <IconButton
          icon={backIcon}
          label="Back"
          disabled={isTransitioning}
          onClick={() => closeAskRisse('/')}
          className="rotate-90"
        />
        <h1 className="text-heading text-ink">Ask Risse</h1>
      </header>
      <div className="min-h-0 flex-1 rounded-card bg-white/60 p-24 shadow-card">
        <RisseChat initialDraft={initialDraft} initialMode={mode} turns={turns}
          save={(turn) => setTurns((current) => [...current, turn])} canSave />
      </div>
    </div>
  )

  return (
    <div className="relative flex h-full flex-col items-center justify-center pb-70">
      <IconButton
        icon={backIcon}
        label="Back"
        disabled={isTransitioning}
        onClick={() => closeAskRisse('/')}
        className="absolute top-92 -left-22 rotate-90"
      />
      <h1
        className={`text-center text-[4.045rem] leading-[1.2] text-ink ${
          fromMascot ? 'motion-safe:animate-[risse-ask-reveal_260ms_cubic-bezier(0.22,1,0.36,1)_both]' : ''
        }`}
      >
        Where will curiosity take you{name ? `, ${name}` : ''}?
      </h1>

      <form
        onSubmit={submit}
        className={`relative mt-62 h-154 w-[calc(100%-2.4rem)] rounded-panel border-[0.15rem] border-paper bg-linear-to-b from-paper from-[14.61%] to-[#fdebc7] shadow-[0_0_1rem_0_rgb(0_0_0/0.25)] focus-within:border-orange/60 ${
          fromMascot ? 'motion-safe:animate-[risse-ask-reveal_260ms_cubic-bezier(0.22,1,0.36,1)_60ms_both]' : ''
        }`}
      >
        <label htmlFor="ask-risse" className="sr-only">
          Ask Risse
        </label>
        <textarea
          id="ask-risse"
          ref={inputRef}
          rows={1}
          maxLength={MAX_QUESTION}
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault()
              submit()
            }
          }}
          placeholder="Ask Risse"
          className="absolute inset-x-0 top-0 h-90 resize-none bg-transparent px-60 pt-33 text-heading leading-[1.2] text-ink caret-orange outline-none placeholder:text-muted"
        />

        <div className="absolute right-160 bottom-25 left-48 flex min-w-0 items-center gap-12">
          <button
            type="button"
            aria-pressed={isLog}
            onClick={() => setIsLog((v) => !v)}
            className={`h-35 rounded-full border border-orange px-18 text-body leading-[1.2] transition-colors ${
              isLog ? 'bg-orange text-paper' : 'bg-transparent text-orange hover:bg-orange/10'
            }`}
          >
            Log
          </button>
          {isLog && <ProjectPicker value={project} onChange={setProject} />}
          <TutorModePicker mode={mode} onChange={setMode} />
          <AttachmentStatus name={attachment.file?.name} onRemove={() => attachment.replace()} />
        </div>

        <input
          ref={fileRef}
          type="file"
          accept={attachment.accept}
          className="hidden"
          onChange={attachment.choose}
        />
        <IconButton
          icon={attachIcon}
          label="Attach file"
          onClick={() => fileRef.current?.click()}
          className="absolute right-106 bottom-15"
        />
        <IconButton
          icon={sendIcon}
          label="Send"
          type="submit"
          disabled={(!question.trim() && !attachment.file) || createLog.isPending || attachment.reading}
          className="absolute right-52 bottom-15 disabled:cursor-not-allowed disabled:opacity-40"
        />
      </form>

      <p role="status" aria-live="polite" className="mt-24 h-24 text-body text-subtle">
        {attachment.error || notice}
      </p>
    </div>
  )
}
