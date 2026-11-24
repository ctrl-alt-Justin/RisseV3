import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from './context'

/** Sends signed-out visitors to /login, then back to where they were going. */
export function RequireAuth() {
  const { user, loading } = useAuth()
  const location = useLocation()

  if (loading) return <div className="h-full bg-paper" aria-busy="true" />
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />
  return <Outlet />
}
