import { useEffect } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useAuth } from '../auth/context'
import { useScribbySplit } from '../components/scribbySplit'
import { ErrorState, LoadingState } from '../components/ui'
import { useModule } from '../data/mentor'
import { useModulePlugin } from '../data/modulePlugins'

export function ScribbyDoPage({ preview = false, sandbox = false }: { preview?: boolean; sandbox?: boolean }) {
  return sandbox ? <SandboxScribbyDo /> : <ActivityScribbyDo preview={preview} />
}

function SandboxScribbyDo() {
  const { user } = useAuth()
  if (!user) {
    return <div className="p-40 text-body text-ink">
      <p>This Scribby Do activity is unavailable.</p>
      <Link to="/modules" className="mt-12 inline-block text-flame underline">Back to modules</Link>
    </div>
  }

  return <ScribbyDoHost
    storageKey={`risse.scribby-do.${user.id}.sandbox`}
    moduleTitle="Free Explore Sandbox"
    mentorGuide=""
    canAskRisse={true}
    back="/modules"
    modulesPath="/modules"
    modulesLabel="Modules"
  />
}

function ActivityScribbyDo({ preview }: { preview: boolean }) {
  const { moduleId = '', activityId = '' } = useParams()
  const { user } = useAuth()
  const activity = useModulePlugin(moduleId, activityId)
  const module = useModule(moduleId)
  const back = preview ? `/library/${moduleId}` : `/modules/${moduleId}`
  const modulesPath = preview ? '/library' : '/modules'
  const modulesLabel = preview ? 'Library' : 'Modules'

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
    storageKey={`risse.scribby-do.${user.id}.${placement.id}`}
    moduleTitle={module.data.title}
    mentorGuide={placement.guide}
    lessonId={placement.lesson_id ?? undefined}
    canAskRisse={!preview}
    back={backTo}
    modulesPath={modulesPath}
    modulesLabel={modulesLabel}
  />
}

function ScribbyDoHost({
  back,
  modulesPath,
  modulesLabel,
  storageKey,
  moduleTitle,
  mentorGuide,
  lessonId,
  canAskRisse,
}: {
  back: string
  modulesPath: string
  modulesLabel: string
  storageKey: string
  moduleTitle: string
  mentorGuide: string
  lessonId?: string
  canAskRisse: boolean
}) {
  const navigate = useNavigate()
  const { openSession } = useScribbySplit()

  useEffect(() => {
    openSession(
      {
        storageKey,
        moduleTitle,
        mentorGuide,
        lessonId,
        canAskRisse,
        returnPath: back,
        modulesPath,
        modulesLabel,
      },
      'scribby-only',
    )
    navigate(back, { replace: true })
  }, [back, modulesPath, modulesLabel, navigate, openSession, storageKey, moduleTitle, mentorGuide, lessonId, canAskRisse])

  return <div className="p-40"><LoadingState label="Opening Scribby Do…" /></div>
}
