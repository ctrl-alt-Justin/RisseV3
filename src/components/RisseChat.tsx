import { Check, Copy, Download, Maximize2, Minimize2, X } from 'lucide-react'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import attachIcon from '../assets/figma/icon-attach.svg'
import sendIcon from '../assets/figma/icon-send.svg'
import { useCreateLog } from '../data/queries'
import { IconButton } from './ui'

/*
 * MODULES_2 — chat with Risse, opened from the mascot in a lesson. It fills the
 * column left of the lesson; expand gives it the whole screen. Risse's messages
 * are plain text with copy / save-to-Logs actions. The assistant isn't
 * connected yet, so Risse answers with a placeholder. Each lesson keeps its
 * own conversation for this browser session.
 */

type Message = { id: string; from: 'me' | 'risse'; text: string; at: number }

const PLACEHOLDER_REPLY =
  'Thanks for asking! I can’t answer yet — my chat brain is still being built. Save this to your Logs (↓) and your mentor can help in the meantime.'

const storageKey = (lessonId: string) => `risse.chat.${lessonId}`

function load(lessonId: string): Message[] {
  try {
    return JSON.parse(sessionStorage.getItem(storageKey(lessonId)) ?? '[]') as Message[]
  } catch {
    return []
  }
}

function RisseMessage({ text }: { text: string }) {
  const createLog = useCreateLog()
  const [copied, setCopied] = useState(false)
  const [saved, setSaved] = useState(false)
  return (
    <li>
      <p className="text-body leading-[1.45] whitespace-pre-wrap text-ink">{text}</p>
      <div className="mt-10 flex items-center gap-6 text-subtle">
        <button
          type="button"
          title={copied ? 'Copied' : 'Copy'}
          aria-label="Copy message"
          onClick={() => {
            navigator.clipboard?.writeText(text).then(() => {
              setCopied(true)
              setTimeout(() => setCopied(false), 1500)
            })
          }}
          className="flex size-30 items-center justify-center rounded-thumb hover:bg-chip/60 hover:text-ink"
        >
          {copied ? <Check className="size-16" /> : <Copy className="size-16" />}
        </button>
        <button
          type="button"
          title={saved ? 'Saved to Logs' : 'Save to Logs'}
          aria-label="Save to Logs"
          disabled={createLog.isPending || saved}
          onClick={() => createLog.mutate({ question: text, projectId: null }, { onSuccess: () => setSaved(true) })}
          className="flex size-30 items-center justify-center rounded-thumb hover:bg-chip/60 hover:text-ink disabled:hover:bg-transparent"
        >
          {saved ? <Check className="size-16 text-orange" /> : <Download className="size-16" />}
        </button>
      </div>
    </li>
  )
}

type Props = {
  lessonId: string
  lessonTitle: string
  expanded: boolean
  onToggleExpand: () => void
  onClose: () => void
}

export function RisseChat({ lessonId, lessonTitle, expanded, onToggleExpand, onClose }: Props) {
  const [messages, setMessages] = useState<Message[]>(() => load(lessonId))
  const [text, setText] = useState('')
  const [typing, setTyping] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)
  const inputRef = useRef<HTMLTextAreaElement>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const endRef = useRef<HTMLDivElement>(null)
  const timer = useRef<number | undefined>(undefined)

  useEffect(() => {
    sessionStorage.setItem(storageKey(lessonId), JSON.stringify(messages))
    endRef.current?.scrollIntoView({ block: 'end' })
  }, [lessonId, messages, typing])

  useEffect(() => {
    inputRef.current?.focus()
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('keydown', onKey)
      window.clearTimeout(timer.current)
    }
  }, [onClose])

  const send = (e?: FormEvent) => {
    e?.preventDefault()
    const body = text.trim()
    if (!body || typing) return
    setMessages((m) => [...m, { id: crypto.randomUUID(), from: 'me', text: body, at: Date.now() }])
    setText('')
    setTyping(true)
    // TODO: replace with the Risse assistant once it exists.
    timer.current = window.setTimeout(() => {
      setMessages((m) => [...m, { id: crypto.randomUUID(), from: 'risse', text: PLACEHOLDER_REPLY, at: Date.now() }])
      setTyping(false)
    }, 700)
  }

  return (
    <section aria-label="Chat with Risse" className="flex h-full flex-col">
      {/* Conversation */}
      <div className="relative min-h-0 flex-1">
        {/* Centred on the lesson panel's "Module" label (its centre is 79 px from the top). */}
        <div className="absolute top-61 right-0 z-10 flex items-center gap-4">
          <button
            type="button"
            onClick={onToggleExpand}
            aria-label={expanded ? 'Show the lesson again' : 'Expand chat'}
            title={expanded ? 'Show the lesson again' : 'Expand chat'}
            className="flex size-36 items-center justify-center rounded-thumb text-ink hover:bg-chip/60"
          >
            {expanded ? <Minimize2 className="size-20" /> : <Maximize2 className="size-20" />}
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close chat"
            title="Close chat"
            className="flex size-36 items-center justify-center rounded-thumb text-ink hover:bg-chip/60"
          >
            <X className="size-20" />
          </button>
        </div>

        <div className="h-full overflow-y-auto pt-66 pr-90 pb-24" aria-live="polite">
          <ol className={`flex flex-col gap-28 ${expanded ? 'mx-auto max-w-900' : ''}`}>
            <RisseMessage
              text={`Let’s think about “${lessonTitle}”. What’s one idea from it you could explain to a friend, and what’s one thing you’re still unsure about?`}
            />
            {messages.map((m) =>
              m.from === 'me' ? (
                <li key={m.id} className="flex justify-end">
                  <p className="max-w-[85%] rounded-[2rem] rounded-br-[0.6rem] bg-chip/60 px-18 py-11 text-body leading-[1.45] whitespace-pre-wrap text-ink">
                    {m.text}
                  </p>
                </li>
              ) : (
                <RisseMessage key={m.id} text={m.text} />
              ),
            )}
            {typing && (
              <li className="flex gap-6 py-8" aria-label="Risse is typing">
                {[0, 150, 300].map((d) => (
                  <span key={d} className="size-8 animate-bounce rounded-full bg-muted" style={{ animationDelay: `${d}ms` }} />
                ))}
              </li>
            )}
          </ol>
          <div ref={endRef} />
        </div>
      </div>

      {/* Composer (MODULES_2: "Ask Risse") */}
      <form
        onSubmit={send}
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
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault()
              send()
            }
          }}
          placeholder="Ask Risse"
          className="absolute inset-x-0 top-0 h-96 resize-none bg-transparent px-36 pt-30 text-body leading-[1.4] text-ink caret-orange outline-none placeholder:text-muted"
        />
        <input
          ref={fileRef}
          type="file"
          className="hidden"
          onChange={(e) => {
            if (e.target.files?.[0]) setNotice(`Attaching files is coming soon (${e.target.files[0].name})`)
            e.target.value = ''
          }}
        />
        {notice && <p className="absolute bottom-20 left-36 text-tiny text-subtle">{notice}</p>}
        <IconButton icon={attachIcon} label="Attach file" size={44} onClick={() => fileRef.current?.click()} className="absolute right-66 bottom-14" />
        <IconButton
          icon={sendIcon}
          label="Send"
          type="submit"
          size={44}
          disabled={!text.trim() || typing}
          className="absolute right-20 bottom-14 disabled:cursor-not-allowed disabled:opacity-40"
        />
      </form>
    </section>
  )
}
