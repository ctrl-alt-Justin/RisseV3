import { Link } from 'react-router-dom'
import type { ModulePlugin } from '../lib/database.types'

export function ScribbyDoLink({ activity }: { activity: ModulePlugin }) {
  return (
    <Link to={`/modules/${activity.module_id}/scribby-do/${activity.id}`}
      aria-label="Open Scribby Do" className="group relative inline-flex w-220 max-w-full rounded-full focus-visible:outline-2 focus-visible:outline-orange">
      <img src="/scribbydo/scribby-do_button_default.png" alt="Open Scribby Do" width="648" height="120" className="block h-auto w-full" />
      <img src="/scribbydo/scribby-do_button_hover.png" alt="" aria-hidden
        className="pointer-events-none absolute inset-0 size-full opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100" />
    </Link>
  )
}
