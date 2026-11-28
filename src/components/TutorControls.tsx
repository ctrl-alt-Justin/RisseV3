import type { TutorMode } from '../lib/tutorProtocol'

export function TutorModePicker({ mode, onChange, disabled }: {
  mode: TutorMode
  onChange: (mode: TutorMode) => void
  disabled?: boolean
}) {
  return (
    <select
      aria-label="Risse teaching mode"
      value={mode}
      onChange={(event) => onChange(event.target.value as TutorMode)}
      disabled={disabled}
      className="max-w-full rounded-full border border-orange bg-paper px-10 py-4 text-tiny text-ink"
    >
      <option value="socratic">Guided</option>
      <option value="competition">Competition</option>
    </select>
  )
}

export function AttachmentStatus({ name, onRemove }: { name?: string; onRemove: () => void }) {
  if (!name) return null
  return (
    <button type="button" onClick={onRemove} title={`Remove ${name}`} className="min-w-0 truncate rounded-full bg-chip px-10 py-4 text-tiny text-ink">
      {name} <span aria-hidden>×</span>
    </button>
  )
}
