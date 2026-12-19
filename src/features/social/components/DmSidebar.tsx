import { useState } from 'react'
import { Plus, Users } from 'lucide-react'
import { NavLink } from 'react-router'
import { useSession } from '@/features/auth/api'
import { UserBar } from '@/features/community/components/UserBar'
import { initials } from '@/features/community/utils'
import { conversationName, useDms } from '../api'
import { CreateGroupDialog } from './CreateGroupDialog'

export function DmSidebar() {
  const dms = useDms()
  const { data: me } = useSession()
  const [creating, setCreating] = useState(false)

  return (
    <aside className="channel-sidebar" aria-label="Direct messages">
      <div className="dm-sidebar-top">
        <NavLink to="/app" end className="channel-link">
          <Users size={16} aria-hidden="true" /> Friends
        </NavLink>
      </div>

      <div className="channel-list">
        <div className="channel-group-title">
          <span>Direct messages</span>
          <button type="button" className="icon-button" aria-label="Create group" title="Create group"
            onClick={() => setCreating(true)}>
            <Plus size={15} aria-hidden="true" />
          </button>
        </div>
        {dms.data?.length === 0 ? <p className="dm-empty">No conversations yet.</p> : null}
        <ul>
          {(dms.data ?? []).map((dm) => {
            const name = conversationName(dm, me?.id)
            return (
              <li key={dm.id}>
                <NavLink className="channel-link dm-link" to={`/app/dms/${dm.id}`}>
                  <span className="avatar avatar-small" aria-hidden="true">{initials(name)}</span>
                  <span className="dm-link-name">{name}</span>
                  {dm.kind === 'GROUP_DM' ? (
                    <span className="dm-link-meta">{dm.participants.length} members</span>
                  ) : null}
                </NavLink>
              </li>
            )
          })}
        </ul>
      </div>

      <UserBar />
      <CreateGroupDialog open={creating} onOpenChange={setCreating} />
    </aside>
  )
}
