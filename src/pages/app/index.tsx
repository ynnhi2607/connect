import { useEffect, useState } from 'react'
import { LogOut, Sparkles } from 'lucide-react'
import { getMe, TOKEN_KEY, type AuthUser } from '../../lib/auth'
import './app.css'

function AppPage() {
  const [user, setUser] = useState<AuthUser | null>(null)

  useEffect(() => {
    let active = true
    const token = localStorage.getItem(TOKEN_KEY)

    if (!token) {
      window.location.replace('/auth')
      return
    }

    getMe(token)
      .then((profile) => {
        if (active) setUser(profile)
      })
      .catch(() => {
        if (!active) return
        localStorage.removeItem(TOKEN_KEY)
        window.location.replace('/auth')
      })

    return () => {
      active = false
    }
  }, [])

  function handleLogout() {
    localStorage.removeItem(TOKEN_KEY)
    window.location.replace('/')
  }

  return (
    <div className="space-shell">
      <header className="space-header">
        <a className="space-brand" href="/" aria-label="ConnectSpace home">
          <Sparkles size={18} strokeWidth={1.3} aria-hidden="true" />
          ConnectSpace
        </a>
        {user && (
          <button className="space-logout" type="button" onClick={handleLogout}>
            <LogOut size={16} strokeWidth={1.5} aria-hidden="true" />
            Log out
          </button>
        )}
      </header>

      <main className="space-content">
        {user ? (
          <>
            <p className="space-eyebrow">Your space</p>
            <h1>
              Welcome back, <em>{user.name}</em>.
            </h1>
            <p className="space-account">{user.email}</p>
          </>
        ) : (
          <p className="space-loading" role="status" aria-live="polite">
            Finding your place...
          </p>
        )}
      </main>
    </div>
  )
}

export default AppPage
