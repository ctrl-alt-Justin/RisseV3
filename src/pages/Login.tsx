import { Eye, EyeOff } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import bg from '../assets/bg.webp'
import logo from '../assets/logo-white.webp'
import { useAuth } from '../auth/context'
import { isSupabaseConfigured, supabase } from '../lib/supabase'

type Mode = 'signin' | 'signup'

const inputClass =
  'h-56 w-full rounded-control border border-muted bg-white px-20 text-body text-ink outline-none transition-colors placeholder:text-muted focus:border-orange focus:ring-2 focus:ring-orange/25'

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative flex min-h-full items-center justify-center p-40">
      <img src={bg} alt="" className="fixed inset-0 -z-10 size-full object-cover" />
      <div className="w-520 rounded-panel bg-paper px-56 py-48 shadow-[0_1rem_4rem_rgb(15_12_43/0.45)]">
        <div className="mb-32 flex items-center gap-16">
          <span className="flex size-56 items-center justify-center rounded-control bg-orange">
            <img src={logo} alt="" className="size-48" />
          </span>
          <span className="font-display text-logo leading-none text-ink">Risse</span>
        </div>
        {children}
      </div>
    </div>
  )
}

export function Login() {
  const { user, loading } = useAuth()
  const location = useLocation()
  const from = (location.state as { from?: string } | null)?.from ?? '/'

  const [mode, setMode] = useState<Mode>('signin')
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [message, setMessage] = useState<string | null>(null)

  if (!isSupabaseConfigured) {
    return (
      <Shell>
        <h1 className="text-name leading-[1.2] font-bold text-ink">Connect Supabase</h1>
        <p className="mt-16 text-body leading-[1.5] text-subtle">
          Copy <code className="rounded bg-chip px-6">.env.example</code> to{' '}
          <code className="rounded bg-chip px-6">.env.local</code>, add your project URL and anon key from Supabase →
          Project Settings → API, then restart the dev server.
        </p>
      </Shell>
    )
  }

  if (!loading && user) return <Navigate to={from} replace />

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setError(null)
    setMessage(null)
    try {
      if (mode === 'signin') {
        const { error } = await supabase.auth.signInWithPassword({ email, password })
        if (error) throw error
      } else {
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: { data: { full_name: fullName.trim() }, emailRedirectTo: window.location.origin },
        })
        if (error) throw error
        if (!data.session) setMessage('Check your email to confirm your account, then sign in.')
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong.')
    } finally {
      setBusy(false)
    }
  }

  const google = async () => {
    setError(null)
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: window.location.origin },
    })
    if (error) setError(error.message)
  }

  const switchMode = (next: Mode) => {
    setMode(next)
    setError(null)
    setMessage(null)
  }

  return (
    <Shell>
      <h1 className="text-name leading-[1.2] font-bold text-ink">
        {mode === 'signin' ? 'Welcome back' : 'Create your account'}
      </h1>
      <p className="mt-8 text-body text-subtle">
        {mode === 'signin' ? 'Sign in to continue to Your Space.' : 'Start building your constellation.'}
      </p>

      <form onSubmit={submit} className="mt-32 flex flex-col gap-16">
        {mode === 'signup' && (
          <label className="flex flex-col gap-8">
            <span className="text-caption text-ink">Full name</span>
            <input
              required
              autoComplete="name"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className={inputClass}
            />
          </label>
        )}
        <label className="flex flex-col gap-8">
          <span className="text-caption text-ink">Email</span>
          <input
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className={inputClass}
          />
        </label>
        <label className="flex flex-col gap-8">
          <span className="text-caption text-ink">Password</span>
          <span className="relative">
            <input
              type={showPassword ? 'text' : 'password'}
              required
              minLength={6}
              autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className={`${inputClass} pr-60`}
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              aria-pressed={showPassword}
              title={showPassword ? 'Hide password' : 'Show password'}
              className="absolute top-1/2 right-10 flex size-40 -translate-y-1/2 items-center justify-center rounded-full text-subtle hover:bg-chip/60 hover:text-ink focus-visible:outline-2 focus-visible:outline-orange"
            >
              {showPassword ? <EyeOff className="size-20" /> : <Eye className="size-20" />}
            </button>
          </span>
        </label>

        {error && (
          <p role="alert" className="text-caption text-flame">
            {error}
          </p>
        )}
        {message && (
          <p role="status" className="text-caption text-ink">
            {message}
          </p>
        )}

        <button
          type="submit"
          disabled={busy}
          className="mt-8 h-56 rounded-full bg-orange text-body text-paper transition-colors hover:bg-flame disabled:opacity-60"
        >
          {busy ? 'Please wait…' : mode === 'signin' ? 'Sign in' : 'Create account'}
        </button>
      </form>

      <div className="my-24 flex items-center gap-16 text-caption text-muted">
        <span className="h-px flex-1 bg-chip" />
        or
        <span className="h-px flex-1 bg-chip" />
      </div>

      <button
        type="button"
        onClick={google}
        className="h-56 w-full rounded-full border border-muted text-body text-ink transition-colors hover:bg-chip/60"
      >
        Continue with Google
      </button>

      <p className="mt-28 text-center text-caption text-subtle">
        {mode === 'signin' ? (
          <>
            New to Risse?{' '}
            <button type="button" onClick={() => switchMode('signup')} className="text-orange hover:underline">
              Create an account
            </button>
          </>
        ) : (
          <>
            Already have an account?{' '}
            <button type="button" onClick={() => switchMode('signin')} className="text-orange hover:underline">
              Sign in
            </button>
          </>
        )}
      </p>
    </Shell>
  )
}
