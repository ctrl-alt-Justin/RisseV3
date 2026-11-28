import type { MouseEvent } from 'react'
import { Link, useLocation } from 'react-router-dom'
import type { ModulePlugin } from '../lib/database.types'
import { useOptionalScribbySplit } from './scribbySplit'

export function ScribbyDoLink({
  activity,
  moduleTitle,
  to,
  caption,
  onOpen,
  className = '',
}: {
  activity?: ModulePlugin
  moduleTitle?: string
  to?: string
  caption?: string
  onOpen?: () => void
  className?: string
}) {
  const split = useOptionalScribbySplit()
  const location = useLocation()
  const href = to ?? (activity ? `/modules/${activity.module_id}/scribby-do/${activity.id}` : '/modules/scribby-do')
  const sublabel = caption ?? (activity?.guide?.trim() ? 'Guide included' : undefined)

  function handleClick(event: MouseEvent<HTMLAnchorElement>) {
    if (
      !split ||
      event.defaultPrevented ||
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    ) {
      return
    }
    event.preventDefault()
    onOpen?.()
    if (activity) {
      split.openActivity(activity, moduleTitle || 'Circuit Activity', location.pathname, 'scribby-only')
    } else {
      split.openSandbox('scribby-only', location.pathname)
    }
  }

  return (
    <Link
      to={href}
      onClick={handleClick}
      aria-label={sublabel ? `Open Scribby Do (${sublabel})` : 'Open Scribby Do'}
      title={sublabel ? `Open Scribby Do · ${sublabel}` : 'Open Scribby Do'}
      className={`group inline-flex max-w-full flex-col items-center rounded-control px-6 py-4 drop-shadow-sm transition-[transform,filter] duration-150 ease-out hover:-translate-y-2 hover:drop-shadow-md focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-orange active:translate-y-0 active:scale-[0.98] ${className}`}
    >
      <span className="relative block w-200 max-w-full">
        <img
          src="/scribbydo/scribby-do_button_default.png"
          alt="Open Scribby Do"
          width={648}
          height={120}
          className="block h-auto w-full"
        />
        <img
          src="/scribbydo/scribby-do_button_hover.png"
          alt=""
          aria-hidden="true"
          width={648}
          height={120}
          className="pointer-events-none absolute inset-0 size-full opacity-0 transition-opacity duration-150 ease-out group-hover:opacity-100 group-focus-visible:opacity-100"
        />
      </span>
      {sublabel && (
        <span className="mt-2 inline-flex items-center gap-5 text-tiny leading-none text-subtle">
          <span className="inline-block size-6 rounded-full bg-orange" aria-hidden="true" />
          <span className="italic">{sublabel}</span>
        </span>
      )}
    </Link>
  )
}
