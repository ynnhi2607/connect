import { Navigate, Outlet, useLocation } from 'react-router'
import { useSession } from './api'
import { FullPageStatus } from '@/shared/ui/FullPageStatus'

/** Renders child routes only for signed-in users; others go to /auth and come back afterwards. */
export function RequireAuth() {
  const session = useSession()
  const location = useLocation()

  if (session.isPending) return <FullPageStatus>Finding your place…</FullPageStatus>
  if (session.isError) return <FullPageStatus tone="error">We could not reach the server. Please retry.</FullPageStatus>
  if (!session.data) {
    return <Navigate to="/auth" replace state={{ from: location.pathname + location.search }} />
  }
  return <Outlet />
}

/** Keeps signed-in users away from the sign-in page. */
export function GuestOnly() {
  const session = useSession()
  if (session.isPending) return <FullPageStatus>Finding your connection…</FullPageStatus>
  if (session.data) return <Navigate to="/app" replace />
  return <Outlet />
}
