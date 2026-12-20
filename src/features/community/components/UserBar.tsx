import { LogOut, Settings } from 'lucide-react'
import { Link, useNavigate } from 'react-router'
import { useLogout, useSession } from '@/features/auth/api'
import { initials } from '../utils'

/** The signed-in user at the bottom of the channel sidebar, like Discord. */
export function UserBar() {
  const { data: user } = useSession()
  const logout = useLogout()
  const navigate = useNavigate()
  if (!user) return null

  return (
    <div className="user-bar">
      <span className="avatar" aria-hidden="true">{initials(user.displayName)}</span>
      <span className="user-bar-name" title={user.email}>{user.displayName}</span>
      <Link className="icon-button" to="/settings" aria-label="Settings" title="Settings">
        <Settings size={16} aria-hidden="true" />
      </Link>
      <button type="button" className="icon-button" aria-label="Log out" title="Log out" disabled={logout.isPending}
        onClick={() => logout.mutate(undefined, { onSuccess: () => navigate('/', { replace: true }) })}>
        <LogOut size={16} aria-hidden="true" />
      </button>
    </div>
  )
}
