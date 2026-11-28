import { useEffect, useRef, useState, type ChangeEvent } from 'react'
import { useInfiniteQuery, useQuery, useQueryClient, type InfiniteData } from '@tanstack/react-query'
import { useAuth } from '../auth/context'
import type { LogTutorTurn } from '../lib/database.types'
import { MAX_ATTACHMENT, MAX_HISTORY, readLines, type Attachment, type TutorDraft, type TutorEvent, type TutorMode, type TutorTurn } from '../lib/tutorProtocol'
import { supabase } from '../lib/supabase'

const fileTypes = '.txt,.md,.js,.ts,.py,.c,.cpp,.h,.hpp,.json,.csv,.html,.css,.vue,.xml,.yaml,.yml,.ino'
const pageSize = 30
type Cursor = Pick<LogTutorTurn, 'created_at' | 'id'>

export function useLogTutor(id: string) {
  const { user } = useAuth()
  const qc = useQueryClient()
  const key = ['logs', 'tutor', user?.id, id]
  const log = useQuery({
    queryKey: ['logs', 'detail', user?.id, id],
    enabled: Boolean(user),
    queryFn: async () => {
      const { data, error } = await supabase.from('logs').select('*').eq('id', id).maybeSingle()
      if (error) throw new Error(error.message)
      return data
    },
  })
  const turns = useInfiniteQuery({
    queryKey: key,
    enabled: Boolean(log.data),
    initialPageParam: null as Cursor | null,
    queryFn: async ({ signal, pageParam }) => {
      let request = supabase.from('log_tutor_turns')
        .select('*')
        .eq('log_id', id).order('created_at', { ascending: false }).order('id', { ascending: false }).limit(pageSize)
        .abortSignal(signal)
      if (pageParam) {
        const { created_at, id } = pageParam
        request = request.or(`created_at.lt.${created_at},and(created_at.eq.${created_at},id.lt.${id})`)
      }
      const { data, error } = await request
      if (error) throw new Error(error.message)
      return data
    },
    getNextPageParam: (last) => last.length >= pageSize ? last.at(-1) : undefined,
    select: (data) => data.pages.flat().reverse().map((turn): TutorTurn => ({
        id: turn.id,
        question: turn.question,
        answer: turn.answer,
        attachment: turn.attachment_name && turn.attachment_text
          ? { name: turn.attachment_name, text: turn.attachment_text } : undefined,
    })),
  })

  async function save(turn: TutorTurn) {
    const { data, error } = await supabase.from('log_tutor_turns').upsert({
      id: turn.id,
      log_id: id,
      question: turn.question,
      answer: turn.answer,
      attachment_name: turn.attachment?.name ?? null,
      attachment_text: turn.attachment?.text ?? null,
    }, { onConflict: 'id', ignoreDuplicates: true }).select().maybeSingle()
    if (error) throw new Error(error.message)
    if (data) {
      await qc.cancelQueries({ queryKey: key, exact: true })
      qc.setQueryData<InfiniteData<LogTutorTurn[]>>(key, (current) => {
        if (!current || current.pages.some((page) => page.some((item) => item.id === turn.id))) return current
        const [first, ...older] = current.pages
        return { ...current, pages: [[data, ...first], ...older] }
      })
    }
    await qc.invalidateQueries({ queryKey: key, exact: true })
  }

  return { log, turns, save }
}

export function useTutorAttachment() {
  const [file, setFile] = useState<Attachment>()
  const [error, setError] = useState('')
  const [reading, setReading] = useState(false)
  const revision = useRef(0)

  function replace(attachment?: Attachment) {
    revision.current++
    setFile(attachment)
    setError('')
    setReading(false)
  }

  async function choose(event: ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget
    const selected = input.files?.[0]
    input.value = ''
    if (!selected) return
    replace()
    const current = revision.current
    const extension = selected.name.slice(selected.name.lastIndexOf('.')).toLowerCase()
    if (!selected.type.startsWith('text/') && !fileTypes.split(',').includes(extension)) {
      setError('Choose a plain-text or code file.')
      return
    }
    if (selected.size > MAX_ATTACHMENT * 4) {
      setError('Choose a file with up to 10,000 characters.')
      return
    }
    setReading(true)
    try {
      const bytes = await selected.arrayBuffer()
      const text = new TextDecoder('utf-8', { fatal: true }).decode(bytes)
      if (current !== revision.current) return
      if (!text.trim() || text.includes('\0') || text.length > MAX_ATTACHMENT) {
        setError('Choose a non-empty text file with up to 10,000 characters.')
        return
      }
      setFile({ name: selected.name.slice(0, 255), text })
    } catch {
      if (current === revision.current) setError('Risse couldn’t read that text file.')
    } finally {
      if (current === revision.current) setReading(false)
    }
  }

  return { file, error, reading, replace, choose, accept: `text/*,${fileTypes}` }
}

export function tutorDraft(text: string, attachment?: Attachment): TutorDraft | null {
  const question = text.trim() || (attachment ? 'Help me understand the attached file.' : '')
  return question ? { question, attachment } : null
}

function recentHistory(turns: TutorTurn[]) {
  const history: TutorTurn[] = []
  let size = 0
  for (const turn of turns.slice(-MAX_HISTORY).reverse()) {
    size += new TextEncoder().encode(JSON.stringify(turn)).length
    if (size > 180_000) break
    history.unshift(turn)
  }
  return history
}

export async function streamTutor(draft: TutorDraft, history: TutorTurn[], mode: TutorMode, lessonId: string | undefined,
  signal: AbortSignal, onText: (answer: string) => void, context?: 'breadboard') {
  const { data: { session } } = await supabase.auth.getSession()
  if (!session) throw new Error('Sign in to ask Risse.')
  const response = await fetch('/api/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.access_token}` },
    body: JSON.stringify({ draft, history: recentHistory(history), mode, lessonId, context }),
    signal,
  })
  if (!response.ok) {
    const body = await response.json().catch(() => null)
    throw new Error(body?.error ?? 'Risse is unavailable. Try again.')
  }
  if (!response.body || !response.headers.get('content-type')?.includes('application/x-ndjson')) {
    throw new Error('Risse is unavailable. Try again.')
  }
  let answer = ''
  for await (const line of readLines(response.body)) {
    if (!line) continue
    const event = JSON.parse(line) as TutorEvent
    if ('error' in event) throw new Error(event.error)
    if ('done' in event && answer.trim()) return answer.trim()
    if ('text' in event) {
      answer += event.text
      onText(answer)
    }
  }
  throw new Error('Risse’s reply was interrupted. Try again.')
}

export function useTutorConversation(turns: TutorTurn[], save: (turn: TutorTurn) => void | Promise<void>, lessonId?: string) {
  const [pending, setPending] = useState<TutorTurn | null>(null)
  const [status, setStatus] = useState<'idle' | 'answering' | 'saving' | 'failed' | 'unsaved'>('idle')
  const [error, setError] = useState('')
  const active = useRef<AbortController | null>(null)

  useEffect(() => () => active.current?.abort(), [])

  async function send(draft: TutorDraft, mode: TutorMode, retry?: TutorTurn) {
    if (active.current) return
    const controller = new AbortController()
    active.current = controller
    const turn: TutorTurn = retry ?? { ...draft, id: crypto.randomUUID(), answer: '' }
    setPending(turn)
    setError('')
    try {
      if (!turn.answer) {
        setStatus('answering')
        turn.answer = await streamTutor(turn, turns, mode, lessonId, controller.signal,
          (answer) => setPending({ ...turn, answer }))
      }
      if (controller.signal.aborted) return
      setPending({ ...turn })
      setStatus('saving')
      await save(turn)
      if (controller.signal.aborted) return
      setPending(null)
      setStatus('idle')
    } catch (failure) {
      if (controller.signal.aborted) return
      setPending({ ...turn })
      setStatus(turn.answer ? 'unsaved' : 'failed')
      setError(turn.answer ? 'Risse answered, but the log couldn’t be saved.' :
        failure instanceof Error ? failure.message : 'Risse couldn’t answer. Try again.')
    } finally {
      active.current = null
    }
  }

  function discard() {
    if (active.current) return
    setPending(null)
    setStatus('idle')
    setError('')
  }

  return { pending, status, error, send, discard }
}
