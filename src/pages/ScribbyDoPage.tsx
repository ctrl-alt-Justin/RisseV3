import { useEffect, useRef } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useAuth } from '../auth/context'
import { ErrorState, LoadingState } from '../components/ui'
import { useModule } from '../data/mentor'
import { useModulePlugin } from '../data/modulePlugins'
import { mountScribbyDo } from '../plugins/scribby-do/mount'

export function ScribbyDoPage({ preview = false }: { preview?: boolean }) {
  const { moduleId = '', activityId = '' } = useParams()
  const { user } = useAuth()
  const activity = useModulePlugin(moduleId, activityId)
  const module = useModule(moduleId)
  const back = preview ? `/library/${moduleId}` : `/modules/${moduleId}`

  if (activity.isPending || module.isPending || (activity.isFetching && !activity.isFetchedAfterMount)) {
    return <div className="p-40"><LoadingState /></div>
  }
  if (activity.error || module.error) {
    return <div className="p-40">
      <ErrorState error={(activity.error ?? module.error)!} onRetry={() => { void activity.refetch(); void module.refetch() }} />
      <Link to={back} className="mt-20 inline-block text-body text-flame underline">Back to module</Link>
    </div>
  }
  if (!activity.data || !module.data || !user || (preview && module.data.created_by !== user.id)) {
    return <div className="p-40 text-body text-ink">
      <p>This Scribby Do activity is unavailable.</p>
      <Link to={back} className="mt-12 inline-block text-flame underline">Back to module</Link>
    </div>
  }

  const placement = activity.data
  const backTo = !preview && placement.lesson_id ? `${back}/lessons/${placement.lesson_id}` : back
  return <ScribbyDoHost
    key={`${user.id}:${placement.id}`}
    storageKey={`risse.scribby-do.${user.id}.${placement.id}`}
    moduleTitle={module.data.title}
    mentorGuide={placement.guide}
    lessonId={placement.lesson_id ?? undefined}
    canAskRisse={!preview}
    back={backTo}
  />
}

function ScribbyDoHost({ back, storageKey, moduleTitle, mentorGuide, lessonId, canAskRisse }: {
  back: string
  storageKey: string
  moduleTitle: string
  mentorGuide: string
  lessonId?: string
  canAskRisse: boolean
}) {
  const navigate = useNavigate()
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!ref.current) return
    return mountScribbyDo(ref.current, {
      storageKey, moduleTitle, mentorGuide, lessonId, canAskRisse,
      onClose: () => navigate(back),
    })
  }, [back, navigate, storageKey, moduleTitle, mentorGuide, lessonId, canAskRisse])
  return <div ref={ref} aria-label="Scribby Do simulator" />
}
