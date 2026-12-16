import { useEffect } from 'react'
import { Outlet } from 'react-router'
import { ServerRail } from './components/ServerRail'
import './community.css'

/** Discord-style shell: server rail on the left, the selected server's view next to it. */
export function Component() {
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
