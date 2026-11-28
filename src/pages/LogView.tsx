import { useEffect } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import backIcon from '../assets/figma/lg-back.svg'
import { LogMenu } from '../components/NotebookMenus'
import { RisseChat } from '../components/RisseChat'
import { ErrorState, IconButton, LoadingState } from '../components/ui'
import { useLogTutor } from '../data/tutor'
import type { TutorDraft, TutorMode } from '../lib/tutorProtocol'

export function LogView() {
  const { logId = '' } = useParams()
  const navigate = useNavigate()
  const location = useLocation()
  const initial = location.state as { draft?: TutorDraft; mode?: TutorMode } | null
  const { log, turns, save } = useLogTutor(logId)
  const projectId = log.data?.project_id
  const back = projectId ? `/notebooks/projects/${projectId}` : '/notebooks'
  const hasReplies = Boolean(turns.data?.length)

  useEffect(() => {
    if (initial?.draft && hasReplies) {
      navigate(location.pathname, { replace: true, state: { mode: initial.mode } })
    }
  }, [initial, hasReplies, location.pathname, navigate])

  if (log.error) return <ErrorState error={log.error} onRetry={() => log.refetch()} />
  if (log.isPending) return <LoadingState />
  if (!log.data) return <p className="p-30 text-body text-ink">Log unavailable. <Link to="/notebooks" className="underline">Go to Notebooks</Link></p>

  return (
    <div className="flex h-full min-h-0 flex-col gap-20 pt-30 pb-24">
      <header className="flex items-center gap-18">
        <IconButton icon={backIcon} label="Back to notebooks" onClick={() => navigate(back)} className="rotate-90" />
        <h1 className="min-w-0 flex-1 truncate text-heading text-ink">{log.data.title}</h1>
        <LogMenu log={log.data} className="relative" onDeleted={() => navigate(back, { replace: true })} />
      </header>
      <div className="min-h-0 flex-1 rounded-card bg-white/60 p-24 shadow-card">
        {!turns.data ? (turns.error ? <ErrorState error={turns.error} onRetry={() => turns.refetch()} /> : <LoadingState />) :
            <RisseChat key={logId} turns={turns.data} save={save} initialDraft={initial?.draft} initialTurnId={logId}
              initialMode={initial?.mode} legacyQuestion={log.data.question}
              older={turns.hasNextPage ? {
                load: () => { void turns.fetchNextPage() },
                loading: turns.isFetchingNextPage,
                error: turns.isFetchNextPageError,
              } : undefined} />}
      </div>
    </div>
  )
}
