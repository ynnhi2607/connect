import { useState } from 'react'
import { Plus, Users } from 'lucide-react'
import { NavLink } from 'react-router'
import { useSession } from '@/features/auth/api'
import { UserBar } from '@/features/community/components/UserBar'
import { VoicePanel } from '@/features/voice/components/VoicePanel'
import { badgeCount, useUnread } from '@/features/notifications/api'
import { Avatar } from '@/shared/ui/Avatar'
import { conversationName, useDms } from '../api'
import { CreateGroupDialog } from './CreateGroupDialog'

export function DmSidebar() {
  const dms = useDms()
  const { data: me } = useSession()
  const [creating, setCreating] = useState(false)
  const unread = useUnread()
  const unreadCount = (channelId: string) => unread.data?.byChannel.get(channelId)?.unreadCount ?? 0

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
                <NavLink className={`channel-link dm-link${unreadCount(dm.id) ? ' channel-link-unread' : ''}`}
                  to={`/app/dms/${dm.id}`}>
                  <Avatar name={name} small
                    userId={dm.kind === 'DM' ? dm.participants.find((person) => person.id !== me?.id)?.id : undefined} />
                  <span className="dm-link-name">{name}</span>
                  {unreadCount(dm.id) ? (
                    <span className="mention-badge" aria-label={`${unreadCount(dm.id)} unread`}>{badgeCount(unreadCount(dm.id))}</span>
                  ) : dm.kind === 'GROUP_DM' ? (
                    <span className="dm-link-meta">{dm.participants.length} members</span>
                  ) : null}
                </NavLink>
              </li>
            )
          })}
        </ul>
      </div>

      <VoicePanel />
      <UserBar />
      <CreateGroupDialog open={creating} onOpenChange={setCreating} />
    </aside>
  )
}
