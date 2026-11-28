import { Check, Copy, Download, Maximize2, Minimize2, X } from 'lucide-react'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import attachIcon from '../assets/figma/icon-attach.svg'
import sendIcon from '../assets/figma/icon-send.svg'
import { useAuth } from '../auth/context'
import { useCreateLog } from '../data/queries'
import { tutorDraft, useTutorAttachment, useTutorConversation } from '../data/tutor'
import { MAX_QUESTION, type TutorDraft, type TutorMode, type TutorTurn } from '../lib/tutorProtocol'
import { AttachmentStatus, TutorModePicker } from './TutorControls'
import { IconButton } from './ui'

function RisseMessage({ text, canSave }: { text: string; canSave: boolean }) {
  const createLog = useCreateLog()
  const [copied, setCopied] = useState(false)
  const [saved, setSaved] = useState(false)
  return (
    <li>
      <p className="text-body leading-[1.45] whitespace-pre-wrap wrap-anywhere text-ink">{text}</p>
      <div className="mt-10 flex items-center gap-6 text-subtle">
        <button
          type="button"
          title={copied ? 'Copied' : 'Copy'}
          aria-label="Copy message"
          onClick={() => {
            navigator.clipboard?.writeText(text).then(() => {
              setCopied(true)
              setTimeout(() => setCopied(false), 1500)
            }).catch(() => setCopied(false))
          }}
          className="flex size-30 items-center justify-center rounded-thumb hover:bg-chip/60 hover:text-ink"
        >
          {copied ? <Check className="size-16" /> : <Copy className="size-16" />}
        </button>
        {canSave && <button
          type="button"
          title={saved ? 'Saved to Logs' : 'Save to Logs'}
          aria-label="Save to Logs"
          disabled={createLog.isPending || saved}
          onClick={() => createLog.mutate({ question: text, projectId: null }, { onSuccess: () => setSaved(true) })}
          className="flex size-30 items-center justify-center rounded-thumb hover:bg-chip/60 hover:text-ink disabled:hover:bg-transparent"
        >
          {saved ? <Check className="size-16 text-orange" /> : <Download className="size-16" />}
        </button>}
        {createLog.error && <span role="alert" className="text-tiny text-flame">Couldn’t save to Logs.</span>}
      </div>
    </li>
  )
}

type Props = {
  lessonId?: string
  greeting?: string
  expanded?: boolean
  onToggleExpand?: () => void
  onClose?: () => void
  turns: TutorTurn[]
  save: (turn: TutorTurn) => void | Promise<void>
  initialDraft?: TutorDraft
  initialTurnId?: string
  initialMode?: TutorMode
  legacyQuestion?: string
  older?: { load: () => void; loading: boolean; error: boolean }
  canSave?: boolean
}

export function LessonChat({ lessonId, lessonTitle, expanded, onToggleExpand, onClose }: {
  lessonId: string
  lessonTitle: string
  expanded: boolean
  onToggleExpand: () => void
  onClose: () => void
}) {
  const { user } = useAuth()
  const key = `risse.tutor.${user?.id}.${lessonId}`
  const [turns, setTurns] = useState<TutorTurn[]>(() => {
    try {
      const data = JSON.parse(sessionStorage.getItem(key) ?? '[]')
      return Array.isArray(data) ? data : []
    } catch {
      return []
    }
  })

  function save(turn: TutorTurn) {
    const next = [...turns, turn].slice(-24)
    setTurns(next)
    try {
      sessionStorage.setItem(key, JSON.stringify(next))
    } catch {
      // Continue in memory if browser storage is disabled or full.
    }
  }

  return <RisseChat
    lessonId={lessonId}
    greeting={`Let’s think about “${lessonTitle}”. What’s one idea you could explain to a friend?`}
    turns={turns}
    save={save}
    expanded={expanded}
    onToggleExpand={onToggleExpand}
    onClose={onClose}
    canSave
  />
}

export function RisseChat({
  lessonId, greeting, expanded, onToggleExpand, onClose, turns, save,
  initialDraft, initialTurnId, initialMode = 'socratic', legacyQuestion, older, canSave = false,
}: Props) {
  const [text, setText] = useState('')
  const [mode, setMode] = useState(initialMode)
  const attachment = useTutorAttachment()
  const { pending, status, error, send, discard } = useTutorConversation(turns, save, lessonId)
  const inputRef = useRef<HTMLTextAreaElement>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const endRef = useRef<HTMLDivElement>(null)
  const start = useRef(() => {
    if (initialDraft && !turns.length) {
      const turn = initialTurnId ? { ...initialDraft, id: initialTurnId, answer: '' } : undefined
      void send(initialDraft, initialMode, turn)
    }
  })
  const busy = status === 'answering' || status === 'saving'
  const lastTurnId = turns.at(-1)?.id

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: 'end' })
  }, [lastTurnId, pending, status])

  useEffect(() => {
    inputRef.current?.focus()
    let mounted = true
    queueMicrotask(() => {
      if (mounted) start.current()
    })
    return () => { mounted = false }
  }, [])

  useEffect(() => {
    if (!onClose) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const submit = (e?: FormEvent) => {
    e?.preventDefault()
    const draft = tutorDraft(text, attachment.file)
    if (!draft || pending || attachment.reading) return
    setText('')
    attachment.replace()
    void send(draft, mode)
  }

  return (
    <section aria-label="Chat with Risse" className="flex h-full flex-col">
      {/* Conversation */}
      <div className="relative min-h-0 flex-1">
        {/* Centred on the lesson panel's "Module" label (its centre is 79 px from the top). */}
        {(onToggleExpand || onClose) && <div className="absolute top-61 right-0 z-10 flex items-center gap-4">
          {onToggleExpand && <button
            type="button"
            onClick={onToggleExpand}
            aria-label={expanded ? 'Show the lesson again' : 'Expand chat'}
            title={expanded ? 'Show the lesson again' : 'Expand chat'}
            className="flex size-36 items-center justify-center rounded-thumb text-ink hover:bg-chip/60"
          >
            {expanded ? <Minimize2 className="size-20" /> : <Maximize2 className="size-20" />}
          </button>}
          {onClose && <button
            type="button"
            onClick={onClose}
            aria-label="Close chat"
            title="Close chat"
            className="flex size-36 items-center justify-center rounded-thumb text-ink hover:bg-chip/60"
          >
            <X className="size-20" />
          </button>}
        </div>}

        <div className={`h-full overflow-y-auto pb-24 ${lessonId ? 'pt-66 pr-90' : 'pt-22 pr-16'}`} aria-live="polite">
          <ol className={`flex flex-col gap-28 ${expanded ? 'mx-auto max-w-900' : ''}`}>
            {older && <li>
              <button type="button" onClick={older.load} disabled={older.loading}
                className="text-caption text-flame underline disabled:opacity-50">
                {older.loading ? 'Loading older replies…' : older.error ? 'Retry loading older replies' : 'Load older replies'}
              </button>
            </li>}
            {greeting && <li className="text-body leading-[1.45] text-ink">{greeting}</li>}
            {legacyQuestion && !turns.length && !pending && (
              <li>
                <p className="whitespace-pre-wrap wrap-anywhere text-body text-ink">{legacyQuestion}</p>
                {legacyQuestion.length <= MAX_QUESTION && (
                  <button type="button" onClick={() => setText(legacyQuestion)} className="mt-8 text-caption text-flame underline">
                    Use this question
                  </button>
                )}
              </li>
            )}
            {turns.map((turn) => (
              <ConversationTurn key={turn.id} turn={turn} canSave={canSave} />
            ))}
            {pending && !turns.some((turn) => turn.id === pending.id) && (
              <ConversationTurn turn={pending} canSave={false} pending />
            )}
            {status === 'answering' && !pending?.answer && (
              <li className="flex gap-6 py-8" aria-label="Risse is typing">
                {[0, 150, 300].map((d) => (
                  <span key={d} className="size-8 animate-bounce rounded-full bg-muted" style={{ animationDelay: `${d}ms` }} />
                ))}
              </li>
            )}
            {status === 'saving' && <li className="text-caption text-subtle">Saving reply…</li>}
            {error && <li className="text-caption text-flame" role="alert">
              <p>{error}</p>
              <div className="mt-6 flex gap-16">
                <button type="button" className="underline" onClick={() => pending && void send(pending, mode, pending)}>
                  {status === 'unsaved' ? 'Retry save' : 'Retry'}
                </button>
                <button type="button" className="underline" onClick={() => {
                  if (pending && !pending.answer) {
                    setText(pending.question)
                    attachment.replace(pending.attachment)
                  }
                  discard()
                }}>{status === 'unsaved' ? 'Discard reply' : 'Edit question'}</button>
              </div>
            </li>}
          </ol>
          <div ref={endRef} />
        </div>
      </div>

      {/* Composer (MODULES_2: "Ask Risse") */}
      <form
        onSubmit={submit}
        className={`relative h-150 shrink-0 rounded-[3rem] border-[0.15rem] border-paper bg-linear-to-b from-paper from-[14.61%] to-[#fdebc7] shadow-[0_0_1rem_0_rgb(0_0_0/0.15)] focus-within:border-orange/60 ${
          expanded ? 'mx-auto w-full max-w-1000' : ''
        }`}
      >
        <label htmlFor="risse-chat" className="sr-only">
          Ask Risse
        </label>
        <textarea
          id="risse-chat"
          ref={inputRef}
          rows={2}
          maxLength={MAX_QUESTION}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault()
              submit()
            }
          }}
          placeholder="Ask Risse"
          className="absolute inset-x-0 top-0 h-96 resize-none bg-transparent px-36 pt-30 text-body leading-[1.4] text-ink caret-orange outline-none placeholder:text-muted"
        />
        <input
          ref={fileRef}
          type="file"
          accept={attachment.accept}
          className="hidden"
          onChange={attachment.choose}
        />
        <div className="absolute bottom-20 right-120 left-36 flex min-w-0 items-center gap-6">
          <TutorModePicker mode={mode} onChange={setMode} disabled={busy} />
          <AttachmentStatus name={attachment.file?.name} onRemove={() => attachment.replace()} />
        </div>
        {attachment.error && <p role="alert" className="absolute bottom-53 left-36 text-tiny text-flame">{attachment.error}</p>}
        <IconButton icon={attachIcon} label="Attach file" size={44} onClick={() => fileRef.current?.click()} className="absolute right-66 bottom-14" />
        <IconButton
          icon={sendIcon}
          label="Send"
          type="submit"
          size={44}
          disabled={(!text.trim() && !attachment.file) || Boolean(pending) || attachment.reading}
          className="absolute right-20 bottom-14 disabled:cursor-not-allowed disabled:opacity-40"
        />
      </form>
    </section>
  )
}

function ConversationTurn({ turn, canSave, pending }: { turn: TutorTurn; canSave: boolean; pending?: boolean }) {
  return (
    <>
      <li className="flex justify-end">
        <div className="max-w-[85%] rounded-[2rem] rounded-br-[0.6rem] bg-chip/60 px-18 py-11 text-body leading-[1.45] text-ink">
          <p className="whitespace-pre-wrap wrap-anywhere">{turn.question}</p>
          {turn.attachment && <p className="mt-5 wrap-anywhere text-tiny text-subtle">{turn.attachment.name}</p>}
        </div>
      </li>
      {turn.answer && (pending
        ? <li className="text-body leading-[1.45] whitespace-pre-wrap wrap-anywhere text-ink">{turn.answer}</li>
        : <RisseMessage text={turn.answer} canSave={canSave} />)}
    </>
  )
}
