import { useEffect } from 'react'
import { Outlet } from 'react-router'
import { useRealtimeWatch, useUserHints } from '@/features/social/useUserHints'
import { ServerRail } from './components/ServerRail'
import './community.css'

/** Discord-style shell: server rail on the left, home (friends, direct messages) or a server next to it. */
export function Component() {
  useUserHints()
  useRealtimeWatch()
  useEffect(() => {
    const previous = document.title
    document.title = 'ConnectSpace'
    return () => {
      document.title = previous
    }
  }, [])

  return (
    <div className="app-shell">
      <ServerRail />
      <Outlet />
    </div>
  )
}
