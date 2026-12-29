import { LogOut, Settings } from 'lucide-react'
import { Link, useNavigate } from 'react-router'
import { useLogout, useSession } from '@/features/auth/api'
import { Avatar } from '@/shared/ui/Avatar'

/** The signed-in user at the bottom of the channel sidebar, like Discord. */
export function UserBar() {
  const { data: user } = useSession()
  const logout = useLogout()
  const navigate = useNavigate()
  if (!user) return null

  return (
    <div className="user-bar">
      <Avatar name={user.displayName} photoOf={user.id} version={user.avatarVersion ?? null}>
        <span className="presence-dot presence-online" />
      </Avatar>
      <span className="user-bar-who" title={user.email}>
        <span className="user-bar-name">{user.displayName}</span>
        <span className="user-bar-handle">@{user.username}</span>
      </span>
      <Link className="icon-button" to="/settings" aria-label="Settings" title="Settings">
        <Settings size={17} aria-hidden="true" />
      </Link>
      <button type="button" className="icon-button icon-button-danger" aria-label="Log out" title="Log out"
        disabled={logout.isPending}
        onClick={() => logout.mutate(undefined, { onSuccess: () => navigate('/', { replace: true }) })}>
        <LogOut size={17} aria-hidden="true" />
      </button>
    </div>
  )
}
