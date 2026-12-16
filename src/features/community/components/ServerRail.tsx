import { useState } from 'react'
import { Plus } from 'lucide-react'
import { NavLink } from 'react-router'
import { useServers } from '../api'
import { initials } from '../utils'
import { CreateServerDialog } from './CreateServerDialog'

export function ServerRail() {
  const servers = useServers()
  const [creating, setCreating] = useState(false)

  return (
    <nav className="server-rail" aria-label="Servers">
      <ul>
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
