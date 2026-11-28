import { BarChart3, ChevronRight, Pencil, Trash2, UserPlus, X } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import backIcon from '../../assets/figma/lg-back.svg'
import { Avatar } from '../../components/Avatar'
import { ErrorState, IconButton, LevelTag, LoadingState, PillButton, ProgressBar, SectionLabel } from '../../components/ui'
import {
  useAddStudent,
  useAssignableModules,
  useAssignModule,
  useClassDetail,
  useClasses,
  useDeleteClass,
  useRemoveStudent,
  useUnassignModule,
  useUpdateClass,
  type ClassDetail as Detail,
} from '../../data/mentor'
import { classReportQuery, studentReportQuery } from '../../data/mentorReports'
import { usePrefetch } from '../../lib/usePrefetch'

function ClassTitle({ detail }: { detail: Detail }) {
  const update = useUpdateClass(detail.cls.id)
  const [editing, setEditing] = useState(false)
  const [name, setName] = useState(detail.cls.name)

  const save = (e: FormEvent) => {
    e.preventDefault()
    if (!name.trim()) return
    setEditing(false)
    if (name.trim() !== detail.cls.name) update.mutate({ name: name.trim() })
  }

  if (editing)
    return (
      <form onSubmit={save} className="flex h-50 items-center gap-14">
        <input
          autoFocus
          value={name}
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => e.key === 'Escape' && setEditing(false)}
          aria-label="Class name"
          className="h-50 w-700 border-b-2 border-orange bg-transparent p-0 font-display text-display leading-none text-ink outline-none"
        />
        <PillButton type="submit" disabled={update.isPending}>
          Save
        </PillButton>
      </form>
    )

  return (
    <div className="flex h-50 min-w-0 items-center gap-12">
      <h1 className="truncate font-display text-display leading-none font-normal text-ink">{detail.cls.name}</h1>
      <button
        type="button"
        aria-label="Rename class"
        title="Rename class"
        onClick={() => {
          setName(detail.cls.name)
          setEditing(true)
        }}
        className="flex size-40 shrink-0 items-center justify-center rounded-full text-muted hover:bg-chip/60 hover:text-ink"
      >
        <Pencil className="size-20" />
      </button>
    </div>
  )
}

/** The class's subject: its region in Your Space. Saves on Enter or when the field loses focus. */
function SubjectField({ detail }: { detail: Detail }) {
  const update = useUpdateClass(detail.cls.id)
  const classes = useClasses()
  const [value, setValue] = useState(detail.cls.subject)
  const subjects = [...new Set((classes.data ?? []).map((c) => c.subject).filter(Boolean))].sort()
  const save = () => {
    if (value.trim() !== detail.cls.subject) update.mutate({ subject: value.trim() })
  }
  return (
    <label className="flex h-41 items-center gap-12 text-body text-subtle">
      Subject
      <input
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onBlur={save}
        onKeyDown={(e) => {
          if (e.key === 'Enter') e.currentTarget.blur()
          if (e.key === 'Escape') setValue(detail.cls.subject)
        }}
        list="class-subjects"
        placeholder="Add a subject (e.g. Robotics)"
        className="h-full w-360 rounded-full border border-muted/70 bg-transparent px-16 text-body text-ink outline-none placeholder:text-muted focus:border-orange"
      />
      <datalist id="class-subjects">
        {subjects.map((s) => (
          <option key={s} value={s} />
        ))}
      </datalist>
      {update.isPending && <span className="text-caption">Saving…</span>}
      {update.error && <span className="text-caption text-flame">{update.error.message}</span>}
    </label>
  )
}

function AddStudentForm({ classId }: { classId: string }) {
  const add = useAddStudent(classId)
  const [email, setEmail] = useState('')
  const [added, setAdded] = useState<string | null>(null)

  const submit = (e: FormEvent) => {
    e.preventDefault()
    setAdded(null)
    add.mutate(email, {
      onSuccess: (p) => {
        setAdded(p.full_name || p.email)
        setEmail('')
      },
    })
  }

  return (
    <form onSubmit={submit} className="mt-20 ml-28">
      <div className="flex items-center gap-12">
        <label className="flex h-49 w-500 items-center gap-10 rounded-full border border-muted bg-white px-18 focus-within:border-orange focus-within:ring-2 focus-within:ring-orange/20">
          <UserPlus className="size-20 shrink-0 text-muted" aria-hidden />
          <span className="sr-only">Student email</span>
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Add a student by email"
            className="min-w-0 flex-1 bg-transparent text-body text-ink outline-none placeholder:text-muted"
          />
        </label>
        <PillButton type="submit" disabled={add.isPending} className="disabled:opacity-60">
          {add.isPending ? 'Adding…' : 'Add'}
        </PillButton>
      </div>
      <p role="status" className="mt-8 h-20 text-caption">
        {add.error ? (
          <span className="text-flame">{add.error.message}. They need to sign up as a student first.</span>
        ) : added ? (
          <span className="text-subtle">Added {added}.</span>
        ) : null}
      </p>
    </form>
  )
}

function Roster({ detail }: { detail: Detail }) {
  const remove = useRemoveStudent(detail.cls.id)
  const prefetch = usePrefetch()

  if (detail.students.length === 0)
    return <p className="mt-8 ml-28 text-body text-muted">No students yet. Add them by the email they signed up with.</p>

  return (
    <div className="mt-8 min-h-0 flex-1 overflow-auto pr-8 pb-30">
      <table className="w-full border-separate border-spacing-y-8 text-left">
        <thead>
          <tr className="text-caption text-subtle">
            <th className="pl-28 font-normal">Student</th>
            {detail.modules.map((m) => (
              <th key={m.id} className="max-w-200 min-w-180 px-14 font-normal">
                <span className="line-clamp-2">{m.title}</span>
              </th>
            ))}
            <th className="w-48" aria-label="Actions" />
          </tr>
        </thead>
        <tbody>
          {detail.students.map((s) => (
            <tr key={s.id} className="group">
              <td className="rounded-l-card bg-white py-14 pl-28 shadow-[inset_0_0_0_0.1rem_var(--color-chip)]">
                {/* Opens the student's profile and progress */}
                <Link
                  to={`/classes/${detail.cls.id}/students/${s.id}`}
                  {...prefetch(() => studentReportQuery(detail.cls.id, s.id))}
                  title="View profile and progress"
                  className="group/student flex items-center gap-14 rounded-control focus-visible:outline-2 focus-visible:outline-orange"
                >
                  <Avatar url={s.avatar_url} name={s.full_name || s.email} className="size-40 rounded-full text-body" />
                  <span className="min-w-0">
                    <span className="block truncate text-body text-ink group-hover/student:text-orange">
                      {s.full_name || 'Unnamed student'}
                    </span>
                    <span className="block truncate text-caption text-muted">{s.email}</span>
                  </span>
                  <ChevronRight
                    className="size-18 shrink-0 text-muted opacity-0 transition-opacity group-hover/student:opacity-100"
                    aria-hidden
                  />
                </Link>
              </td>
              {detail.modules.map((m) => {
                const e = detail.progress.get(`${s.id}:${m.id}`)
                return (
                  <td key={m.id} className="bg-white px-14 py-14 shadow-[inset_0_0.1rem_0_var(--color-chip),inset_0_-0.1rem_0_var(--color-chip)]">
                    {e ? (
                      <div className="flex items-center gap-10">
                        <div className="flex-1">
                          <ProgressBar value={e.completed_steps} max={Math.max(m.step_count, 1)} track="bg-chip" />
                        </div>
                        <span className="text-caption whitespace-nowrap text-periwinkle">
                          {e.completed_steps}/{m.step_count}
                        </span>
                      </div>
                    ) : (
                      <span className="text-caption text-muted">Not started</span>
                    )}
                  </td>
                )
              })}
              <td className="rounded-r-card bg-white pr-10 shadow-[inset_-0.1rem_0_0_var(--color-chip),inset_0_0.1rem_0_var(--color-chip),inset_0_-0.1rem_0_var(--color-chip)]">
                <button
                  type="button"
                  aria-label={`Remove ${s.full_name || s.email} from class`}
                  title="Remove from class"
                  disabled={remove.isPending}
                  onClick={() => {
                    if (window.confirm(`Remove ${s.full_name || s.email} from this class?`)) remove.mutate(s.id)
                  }}
                  className="flex size-36 items-center justify-center rounded-full text-muted opacity-0 transition-opacity group-focus-within:opacity-100 group-hover:opacity-100 hover:bg-chip/60 hover:text-flame"
                >
                  <X className="size-18" />
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function AssignedModules({ detail }: { detail: Detail }) {
  const assignable = useAssignableModules()
  const assign = useAssignModule(detail.cls.id)
  const unassign = useUnassignModule(detail.cls.id)
  const [pick, setPick] = useState('')

  const assignedIds = new Set(detail.modules.map((m) => m.id))
  const options = (assignable.data ?? []).filter((m) => !assignedIds.has(m.id))

  return (
    <section className="flex min-h-0 flex-col">
      <SectionLabel count={detail.modules.length}>Assigned modules</SectionLabel>

      <form
        className="mt-16 ml-28 flex items-center gap-10"
        onSubmit={(e) => {
          e.preventDefault()
          if (pick) assign.mutate(pick, { onSuccess: () => setPick('') })
        }}
      >
        <select
          aria-label="Module to assign"
          value={pick}
          onChange={(e) => setPick(e.target.value)}
          className="h-49 min-w-0 flex-1 rounded-full border border-muted bg-white px-18 text-body text-ink outline-none focus:border-orange"
        >
          <option value="">{options.length ? 'Choose a published module…' : 'No more published modules'}</option>
          {options.map((m) => (
            <option key={m.id} value={m.id}>
              {m.title}
              {m.created_by ? '' : ' (Risse catalog)'}
            </option>
          ))}
        </select>
        <PillButton type="submit" disabled={!pick || assign.isPending} className="disabled:opacity-50">
          Assign
        </PillButton>
      </form>
      {assign.error && <p className="mt-6 ml-28 text-caption text-flame">{assign.error.message}</p>}

      <ul className="mt-16 flex min-h-0 flex-1 flex-col gap-12 overflow-y-auto pb-30 pl-28">
        {detail.modules.map((m) => (
          <li key={m.id} className="group flex items-center gap-14 rounded-card border border-muted bg-white px-20 py-16">
            <div className="min-w-0 flex-1">
              <p className="truncate text-body text-ink">{m.title}</p>
              <div className="mt-6 flex items-center gap-10">
                <LevelTag level={m.level} />
                <span className="text-caption text-subtle">
                  {m.step_count} {m.step_count === 1 ? 'lesson' : 'lessons'}
                </span>
                {m.created_by && (
                  <Link to={`/library/${m.id}`} className="text-caption text-orange hover:underline">
                    Edit
                  </Link>
                )}
              </div>
            </div>
            <button
              type="button"
              aria-label={`Unassign ${m.title}`}
              title="Unassign"
              disabled={unassign.isPending}
              onClick={() => unassign.mutate(m.id)}
              className="flex size-36 shrink-0 items-center justify-center rounded-full text-muted opacity-0 transition-opacity group-focus-within:opacity-100 group-hover:opacity-100 hover:bg-chip/60 hover:text-flame"
            >
              <X className="size-18" />
            </button>
          </li>
        ))}
        {detail.modules.length === 0 && (
          <li className="text-body text-muted">Assign modules so students in this class can see them.</li>
        )}
      </ul>
    </section>
  )
}

export function ClassDetail() {
  const { classId = '' } = useParams()
  const navigate = useNavigate()
  const detail = useClassDetail(classId)
  const del = useDeleteClass()
  const prefetch = usePrefetch()

  return (
    <div className="relative flex h-full flex-col">
      <IconButton
        icon={backIcon}
        label="Back to classes"
        onClick={() => navigate('/classes')}
        className="absolute top-[57px] -left-[30px] rotate-90"
      />

      {detail.isPending ? (
        <div className="pt-150">
          <LoadingState />
        </div>
      ) : detail.error ? (
        <div className="pt-150">
          <ErrorState error={detail.error} onRetry={() => detail.refetch()} />
        </div>
      ) : !detail.data ? (
        <div className="pt-150">
          <ErrorState error={new Error('Class not found.')} />
        </div>
      ) : (
        <>
          {/* Title (same spot as other pages), then the subject, then breathing room before Students */}
          <header className="flex shrink-0 items-start justify-between gap-24 pt-63 pb-36 pl-10">
            <div className="flex min-w-0 flex-col gap-22">
              <ClassTitle key={detail.data.cls.name} detail={detail.data} />
              <SubjectField key={detail.data.cls.subject} detail={detail.data} />
            </div>
            <div className="mt-8 mr-8 flex items-center gap-8">
            <Link
              to={`/classes/${classId}/insights`}
              {...prefetch(() => classReportQuery(classId))}
              className="flex h-44 items-center gap-8 rounded-full bg-orange px-20 text-body text-paper hover:bg-flame"
            >
              <BarChart3 className="size-18" aria-hidden /> Data &amp; analysis
            </Link>
            <button
              type="button"
              disabled={del.isPending}
              onClick={() => {
                if (
                  window.confirm(
                    `Delete “${detail.data!.cls.name}”? Students and module assignments in this class will be unlinked (students keep their own progress).`,
                  )
                )
                  del.mutate(classId, { onSuccess: () => navigate('/classes', { replace: true }) })
              }}
              className="flex items-center gap-8 rounded-full px-16 py-8 text-body text-subtle hover:bg-chip/60 hover:text-flame disabled:opacity-50"
            >
              <Trash2 className="size-18" /> {del.isPending ? 'Deleting…' : 'Delete class'}
            </button>
            </div>
          </header>
          {del.error && (
            <p role="alert" className="mb-12 pl-10 text-caption text-flame">
              Could not delete class: {del.error.message}
            </p>
          )}

          <div className="grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)_46rem] grid-rows-[minmax(0,1fr)] gap-40">
            <section className="flex min-h-0 flex-col">
              <SectionLabel count={detail.data.students.length}>Students</SectionLabel>
              <AddStudentForm classId={classId} />
              <Roster detail={detail.data} />
            </section>
            <AssignedModules detail={detail.data} />
          </div>
        </>
      )}
    </div>
  )
}
