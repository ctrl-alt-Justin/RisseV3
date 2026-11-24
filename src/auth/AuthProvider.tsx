import type { Session } from '@supabase/supabase-js'
import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { isSupabaseConfigured, supabase } from '../lib/supabase'
import { AuthContext } from './context'

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient()
  const [session, setSession] = useState<Session | null>(null)
  const [loading, setLoading] = useState(isSupabaseConfigured)
  const userIdRef = useRef<string | null>(null)

  useEffect(() => {
    if (!isSupabaseConfigured) return

    const apply = (next: Session | null) => {
      const nextId = next?.user.id ?? null
      // Never show one student's cached data to the next person who signs in.
      if (nextId !== userIdRef.current) queryClient.clear()
      userIdRef.current = nextId
      setSession(next)
    }

    supabase.auth.getSession().then(({ data }) => {
      apply(data.session)
      setLoading(false)
    })
    const { data: sub } = supabase.auth.onAuthStateChange((_event, next) => apply(next))
    return () => sub.subscription.unsubscribe()
  }, [queryClient])

  return (
    <AuthContext.Provider value={{ session, user: session?.user ?? null, loading }}>{children}</AuthContext.Provider>
  )
}
