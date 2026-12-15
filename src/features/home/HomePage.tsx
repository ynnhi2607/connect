import { LogOut, Settings, Sparkles } from 'lucide-react'
import { Link, useNavigate } from 'react-router'
import { useLogout, useSession } from '@/features/auth/api'
import './home.css'

export function Component() {
  const { data: user } = useSession()
  const logout = useLogout()
  const navigate = useNavigate()

  function handleLogout() {
    logout.mutate(undefined, { onSuccess: () => navigate('/', { replace: true }) })
  }

  // RequireAuth guarantees a user here.
  if (!user) return null

  return (
    <div className="space-shell">
      <header className="space-header">
        <Link className="space-brand" to="/" aria-label="ConnectSpace home">
          <Sparkles size={18} strokeWidth={1.3} aria-hidden="true" />
          ConnectSpace
        </Link>
        <nav className="space-actions" aria-label="Account">
          <Link className="space-logout" to="/settings">
            <Settings size={16} strokeWidth={1.5} aria-hidden="true" />
            Settings
          </Link>
          <button className="space-logout" type="button" onClick={handleLogout} disabled={logout.isPending}>
            <LogOut size={16} strokeWidth={1.5} aria-hidden="true" />
            Log out
          </button>
        </nav>
      </header>

      <main className="space-content">
        <p className="space-eyebrow">Your space</p>
        <h1>
          Welcome back, <em>{user.displayName}</em>.
        </h1>
        <p className="space-account">{user.email}</p>
      </main>
    </div>
  )
}
