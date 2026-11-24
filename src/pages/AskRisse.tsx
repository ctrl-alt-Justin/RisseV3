import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import backIcon from '../assets/figma/lg-back.svg'
import attachIcon from '../assets/figma/icon-attach.svg'
import caretIcon from '../assets/figma/icon-caret-down.svg'
import kebabIcon from '../assets/figma/icon-kebab.svg'
import sendIcon from '../assets/figma/icon-send.svg'
import { IconButton } from '../components/ui'
import { useCreateLog, useProfile, useProjects } from '../data/queries'
import { firstName } from '../lib/format'

/** LOGS_0 — "Ask Risse": the start screen for a new log. */
export function AskRisse() {
  const navigate = useNavigate()
  const inputRef = useRef<HTMLTextAreaElement>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const [question, setQuestion] = useState('')
  const [isLog, setIsLog] = useState(true)
  const [project, setProject] = useState('')
  const [notice, setNotice] = useState<string | null>(null)

  const profile = useProfile()
  const projects = useProjects()
  const createLog = useCreateLog()
  const name = firstName(profile.data?.full_name)

  useEffect(() => {
    inputRef.current?.focus()
  }, [])

  useEffect(() => {
    if (!notice) return
    const t = setTimeout(() => setNotice(null), 3000)
    return () => clearTimeout(t)
  }, [notice])

  const submit = (e?: FormEvent) => {
    e?.preventDefault()
    const text = question.trim()
    if (!text || createLog.isPending) return
    if (!isLog) {
      // TODO: send to the Risse assistant once it exists.
      setNotice('Sent to Risse')
      setQuestion('')
      return
    }
    createLog.mutate(
      { question: text, projectId: project || null },
      {
        onSuccess: () => {
          const target = projects.data?.find((p) => p.id === project)?.name
          setNotice(`Saved to Logs${target ? ` · ${target}` : ''}`)
          setQuestion('')
          inputRef.current?.focus()
        },
        onError: (err) => setNotice(`Couldn’t save: ${err.message}`),
      },
    )
  }

  return (
    <div className="relative flex h-full flex-col items-center justify-center pb-70">
      <IconButton
        icon={backIcon}
        label="Back"
        onClick={() => navigate(-1)}
        className="absolute top-92 -left-22 rotate-90"
      />
      <IconButton icon={kebabIcon} label="More options" className="absolute top-89 right-9" />

      <h1 className="text-center text-[4.045rem] leading-[1.2] text-ink">Where will curiosity take you{name ? `, ${name}` : ''}?</h1>

      <form
        onSubmit={submit}
        className="relative mt-62 h-154 w-[calc(100%-2.4rem)] rounded-panel border-[0.15rem] border-paper bg-linear-to-b from-paper from-[14.61%] to-[#fdebc7] shadow-[0_0_1rem_0_rgb(0_0_0/0.25)] focus-within:border-orange/60"
      >
        <label htmlFor="ask-risse" className="sr-only">
          Ask Risse
        </label>
        <textarea
          id="ask-risse"
          ref={inputRef}
          rows={1}
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault()
              submit()
            }
          }}
          placeholder="Ask Risse"
          className="absolute inset-x-0 top-0 h-90 resize-none bg-transparent px-60 pt-33 text-heading leading-[1.2] text-ink caret-orange outline-none placeholder:text-muted"
        />

        <div className="absolute bottom-25 left-48 flex items-center gap-12">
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
          <label className="relative flex h-35 items-center rounded-full border border-orange text-orange hover:bg-orange/10">
            <span className="sr-only">Project</span>
            <select
              value={project}
              onChange={(e) => setProject(e.target.value)}
              className="h-full cursor-pointer appearance-none rounded-full bg-transparent pr-50 pl-26 text-body leading-[1.2] outline-none"
            >
              <option value="">Project</option>
              {(projects.data ?? []).map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
            <img src={caretIcon} alt="" className="pointer-events-none absolute right-23 h-7 w-13" />
          </label>
        </div>

        <input
          ref={fileRef}
          type="file"
          className="hidden"
          onChange={(e) => e.target.files?.[0] && setNotice(`Attached ${e.target.files[0].name}`)}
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
          disabled={!question.trim() || createLog.isPending}
          className="absolute right-52 bottom-15 disabled:cursor-not-allowed disabled:opacity-40"
        />
      </form>

      <p role="status" aria-live="polite" className="mt-24 h-24 text-body text-subtle">
        {notice}
      </p>
    </div>
  )
}
