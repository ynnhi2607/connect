import { useState } from 'react'
import { MessageCircle, Plus } from 'lucide-react'
import { NavLink, useLocation } from 'react-router'
import { useServers } from '../api'
import { initials } from '../utils'
import { CreateServerDialog } from './CreateServerDialog'

export function ServerRail() {
  const servers = useServers()
  const [creating, setCreating] = useState(false)
  const { pathname } = useLocation()
  const onHome = pathname === '/app' || pathname.startsWith('/app/dms')

  return (
    <nav className="server-rail" aria-label="Servers">
      <ul>
        <li>
          {/* Home stays highlighted on /app and /app/dms/*, not on servers. */}
          <NavLink to="/app" end className={() => `server-icon server-icon-home${onHome ? ' active' : ''}`}
            aria-label="Home" title="Friends and direct messages">
            <MessageCircle size={22} aria-hidden="true" />
          </NavLink>
        </li>
        <li className="server-rail-separator" aria-hidden="true" />
        {(servers.data ?? []).map((server) => (
          <li key={server.id}>
            <NavLink to={`/app/servers/${server.id}`} className="server-icon" title={server.name}
              aria-label={server.name}>
              {initials(server.name)}
            </NavLink>
          </li>
        ))}
        <li>
          <button type="button" className="server-icon server-icon-add" onClick={() => setCreating(true)}
            aria-label="Add a server" title="Add a server">
            <Plus size={20} aria-hidden="true" />
          </button>
        </li>
      </ul>
      <CreateServerDialog open={creating} onOpenChange={setCreating} />
    </nav>
  )
}
