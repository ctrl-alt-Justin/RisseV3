import { Navigate, Outlet, useOutletContext } from 'react-router-dom'
import { ErrorState } from '../components/ui'
import { useProfile } from '../data/queries'
import type { UserRole } from '../lib/database.types'
import { ROLE_HOME } from './roles'

/** Renders child routes only for the given role; sends everyone else to their own home. */
export function RoleGate({ role }: { role: UserRole }) {
  // Pass the layout's context (e.g. sidebar state) through to the pages below.
  const layoutContext = useOutletContext()
  const profile = useProfile()
  if (profile.isPending) return <div className="h-full" aria-busy="true" />
  if (profile.error) return <ErrorState error={profile.error} onRetry={() => profile.refetch()} />
  const actual = profile.data?.role ?? 'student'
  if (actual !== role) return <Navigate to={ROLE_HOME[actual]} replace />
  return <Outlet context={layoutContext} />
}
