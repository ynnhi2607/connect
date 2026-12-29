import { useEffect, useMemo, useState } from 'react'
import { Outlet, useLocation } from 'react-router'
import { CallProvider } from '@/features/calls/CallProvider'
import { useRealtimeWatch, useUserHints } from '@/features/social/useUserHints'
import { VoiceProvider } from '@/features/voice/VoiceProvider'
import { ServerRail } from './components/ServerRail'
import { MobileNavContext } from './mobileNav'
import './community.css'

/**
 * Discord-style shell: server rail on the left, home (friends, direct messages) or a server next to it.
 * Calls and voice live here too, so an incoming call rings and voice keeps playing on any page.
 * On phones the rail and the sidebar become a drawer that closes whenever the route changes.
 */
export function Component() {
  useUserHints()
  useRealtimeWatch()
  const { pathname } = useLocation()
  const [navOpen, setNavOpen] = useState(false)
  const [closedFor, setClosedFor] = useState(pathname)
  // Picking a channel or conversation closes the drawer (state adjusted during render, no effect).
  if (closedFor !== pathname) {
    setClosedFor(pathname)
    setNavOpen(false)
  }
  const mobileNav = useMemo(() => ({ open: navOpen, setOpen: setNavOpen }), [navOpen])

  useEffect(() => {
    const previous = document.title
    document.title = 'ConnectSpace'
    return () => {
      document.title = previous
    }
  }, [])

  useEffect(() => {
    if (!navOpen) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setNavOpen(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [navOpen])

  return (
    <CallProvider>
      <VoiceProvider>
        <MobileNavContext.Provider value={mobileNav}>
          <div className={`app-shell${navOpen ? ' nav-open' : ''}`}>
            <ServerRail />
            <Outlet />
            {navOpen ? (
              <button type="button" className="mobile-nav-backdrop" aria-label="Close navigation"
                onClick={() => setNavOpen(false)} />
            ) : null}
          </div>
        </MobileNavContext.Provider>
      </VoiceProvider>
    </CallProvider>
  )
}
