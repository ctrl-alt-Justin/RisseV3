import type { ModuleStatus } from '../../lib/database.types'

export function StatusChip({ status }: { status: ModuleStatus }) {
  return status === 'published' ? (
    <span className="inline-flex h-24 items-center rounded-full border border-orange px-10 text-tiny text-orange">
      Published
    </span>
  ) : (
    <span className="inline-flex h-24 items-center rounded-full bg-chip px-10 text-tiny text-subtle">Draft</span>
  )
}
