import { useState } from 'react'
import { MessageCircle, Plus } from 'lucide-react'
import { NavLink, useLocation } from 'react-router'
import { badgeCount, useUnread } from '@/features/notifications/api'
import { InboxButton } from '@/features/notifications/InboxButton'
import { useServers } from '../api'
import { initials } from '../utils'
import { CreateServerDialog } from './CreateServerDialog'

export function ServerRail() {
  const servers = useServers()
  const unread = useUnread()
  const [creating, setCreating] = useState(false)
  const { pathname } = useLocation()
  const onHome = pathname === '/app' || pathname.startsWith('/app/dms')
  const directUnread = unread.data?.directUnread ?? 0

  return (
    <nav className="server-rail" aria-label="Servers">
      <ul>
        <li>
          {/* Home stays highlighted on /app and /app/dms/*, not on servers. */}
          <NavLink to="/app" end className={() => `server-icon server-icon-home${onHome ? ' active' : ''}`}
            aria-label="Home" title={directUnread ? `${directUnread} unread direct messages` : 'Friends and direct messages'}>
            <MessageCircle size={22} aria-hidden="true" />
            {directUnread ? <span className="rail-badge" aria-hidden="true">{badgeCount(directUnread)}</span> : null}
          </NavLink>
        </li>
        <li className="server-rail-separator" aria-hidden="true" />
        {(servers.data ?? []).map((server) => {
          const state = unread.data?.byServer.get(server.id)
          return (
            <li key={server.id} className={state?.unread ? 'server-unread' : undefined}>
              <NavLink to={`/app/servers/${server.id}`} className="server-icon" aria-label={server.name}
                title={state?.mentions ? `${server.name}: ${state.mentions} mentions` : server.name}>
                {initials(server.name)}
                {state?.mentions ? <span className="rail-badge" aria-hidden="true">{badgeCount(state.mentions)}</span> : null}
              </NavLink>
            </li>
          )
        })}
        <li>
          <button type="button" className="server-icon server-icon-add" onClick={() => setCreating(true)}
            aria-label="Add a server" title="Add a server">
            <Plus size={20} aria-hidden="true" />
          </button>
        </li>
        <li className="server-rail-separator" aria-hidden="true" />
        <li>
          <InboxButton />
        </li>
      </ul>
      <CreateServerDialog open={creating} onOpenChange={setCreating} />
    </nav>
  )
}
