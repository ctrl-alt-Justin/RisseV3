import { Trash2 } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import addIcon from '../../assets/figma/icon-add.svg'
import { EmptyState, ErrorState, IconButton, LoadingState, PageHeader, PillButton, SectionLabel } from '../../components/ui'
import { useClasses, useCreateClass, useDeleteClass, type ClassSummary, classDetailQuery } from '../../data/mentor'
import { useProfile } from '../../data/queries'
import { firstName } from '../../lib/format'
import { usePrefetch } from '../../lib/usePrefetch'

function ClassCard({ cls }: { cls: ClassSummary }) {
  const prefetch = usePrefetch()
  const del = useDeleteClass()
  return (
    <Link
      to={`/classes/${cls.id}`}
      {...prefetch(() => classDetailQuery(cls.id))}
      className="group relative flex h-162 flex-col justify-between rounded-card border border-muted p-30 transition-[border-color,box-shadow] hover:border-orange hover:shadow-glow focus-visible:outline-2 focus-visible:outline-orange"
    >
      <span className="min-w-0 pr-36">
        {cls.subject && <span className="mb-4 block truncate text-caption text-subtle">{cls.subject}</span>}
        <span className="block truncate text-heading leading-[1.2] text-ink">{cls.name}</span>
      </span>
      <button
        type="button"
        aria-label={`Delete ${cls.name}`}
        title="Delete class"
        disabled={del.isPending}
        onClick={(e) => {
          e.preventDefault()
          e.stopPropagation()
          if (
            window.confirm(
              `Delete “${cls.name}”? Students and module assignments in this class will be unlinked (students keep their own progress).`,
            )
          ) {
            del.mutate(cls.id)
          }
        }}
        className="absolute top-18 right-18 flex size-36 items-center justify-center rounded-full text-muted opacity-0 transition-opacity group-focus-within:opacity-100 group-hover:opacity-100 hover:bg-chip/60 hover:text-flame disabled:opacity-50"
      >
        <Trash2 className="size-18" />
      </button>
      <span className="flex items-baseline justify-between text-body leading-[1.2] text-muted">
        <span>
          {cls.studentCount} {cls.studentCount === 1 ? 'Student' : 'Students'}
        </span>
        <span>
          {cls.moduleCount} {cls.moduleCount === 1 ? 'Module' : 'Modules'}
        </span>
      </span>
    </Link>
  )
}

function NewClassForm({ subjects, onDone }: { subjects: string[]; onDone: () => void }) {
  const navigate = useNavigate()
  const create = useCreateClass()
  const [name, setName] = useState('')
  const [subject, setSubject] = useState('')

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!name.trim()) return
    create.mutate({ name, subject }, { onSuccess: (cls) => navigate(`/classes/${cls.id}`) })
  }

  return (
    <form
      onSubmit={submit}
      onKeyDown={(e) => e.key === 'Escape' && onDone()}
      className="flex min-h-162 flex-col justify-between gap-16 rounded-card border-2 border-orange px-30 pt-28 pb-24 shadow-glow"
    >
      <label className="flex flex-col gap-8">
        <span className="text-caption text-subtle">New class name</span>
        <input
          autoFocus
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="e.g. Grade 10 – Robotics"
          className="border-b border-muted bg-transparent pb-6 text-heading text-ink outline-none placeholder:text-muted focus:border-orange"
        />
      </label>
      <label className="flex flex-col gap-8">
        <span className="text-caption text-subtle">Subject</span>
        <input
          value={subject}
          onChange={(e) => setSubject(e.target.value)}
          list="class-subjects"
          placeholder="e.g. Robotics"
          className="border-b border-muted bg-transparent pb-6 text-body text-ink outline-none placeholder:text-muted focus:border-orange"
        />
        <datalist id="class-subjects">
          {subjects.map((s) => (
            <option key={s} value={s} />
          ))}
        </datalist>
      </label>
      <div className="flex items-center gap-14">
        <PillButton type="submit" disabled={!name.trim() || create.isPending} className="disabled:opacity-50">
          {create.isPending ? 'Creating…' : 'Create'}
        </PillButton>
        <button type="button" onClick={onDone} className="text-body text-subtle hover:text-ink">
          Cancel
        </button>
        {create.error && <span className="truncate text-caption text-flame">{create.error.message}</span>}
      </div>
    </form>
  )
}

export function Classes() {
  const classes = useClasses()
  const profile = useProfile()
  const [creating, setCreating] = useState(false)
  const name = firstName(profile.data?.full_name)

  return (
    <div className="flex h-full flex-col">
      <PageHeader
        title="Classes"
        actions={
          <IconButton icon={addIcon} size={49} label="New class" onClick={() => setCreating(true)} className="mr-8" />
        }
      />

      <SectionLabel count={classes.data?.length}>{name ? `${name}’s classes` : 'Your classes'}</SectionLabel>

      {classes.isPending ? (
        <LoadingState />
      ) : classes.error ? (
        <ErrorState error={classes.error} onRetry={() => classes.refetch()} />
      ) : classes.data.length === 0 && !creating ? (
        <div className="mt-23">
          <EmptyState title="No classes yet">
            <p className="text-body text-subtle">Create a class, add students by email, then assign modules from your Library.</p>
            <PillButton onClick={() => setCreating(true)}>New class</PillButton>
          </EmptyState>
        </div>
      ) : (
        <div className="mt-23 grid min-h-0 flex-1 auto-rows-min grid-cols-3 gap-x-37 gap-y-26 overflow-y-auto pb-40">
          {creating && (
            <NewClassForm
              subjects={[...new Set(classes.data.map((c) => c.subject).filter(Boolean))].sort()}
              onDone={() => setCreating(false)}
            />
          )}
          {classes.data.map((c) => (
            <ClassCard key={c.id} cls={c} />
          ))}
        </div>
      )}
    </div>
  )
}
