import type { Session, User } from '@supabase/supabase-js'
import { createContext, useContext } from 'react'

export type AuthState = {
  session: Session | null
  user: User | null
  /** True until the stored session has been checked on startup. */
  loading: boolean
}

export const AuthContext = createContext<AuthState>({ session: null, user: null, loading: true })

export function useAuth() {
  return useContext(AuthContext)
}
