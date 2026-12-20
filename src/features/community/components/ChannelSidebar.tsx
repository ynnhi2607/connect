import { useState } from 'react'
import { Menu } from '@base-ui/react/menu'
import { ChevronDown, Hash, LogOut, Plus, Trash2, UserPlus } from 'lucide-react'
import { NavLink, useNavigate } from 'react-router'
import { badgeCount, useUnread } from '@/features/notifications/api'
import { messageForError } from '@/shared/api/messages'
import { Modal } from '@/shared/ui/Modal'
import { canModerate, type ServerDetail, useDeleteServer, useLeaveServer } from '../api'
import { CreateChannelDialog } from './CreateChannelDialog'
import { InviteDialog } from './InviteDialog'
import { UserBar } from './UserBar'
import { VoiceChannelList } from '@/features/voice/components/VoiceChannelList'
import { VoicePanel } from '@/features/voice/components/VoicePanel'

type Dialog = 'invite' | 'channel' | 'leave' | 'delete' | null

export function ChannelSidebar({ server }: { server: ServerDetail }) {
  const [dialog, setDialog] = useState<Dialog>(null)
  const unread = useUnread()
  const leave = useLeaveServer()
  const remove = useDeleteServer()
  const navigate = useNavigate()
  const isOwner = server.myRole === 'OWNER'
  const drop = isOwner ? remove : leave

  function confirmDrop() {
    drop.mutate(server.id, { onSuccess: () => navigate('/app', { replace: true }) })
  }

  return (
    <aside className="channel-sidebar" aria-label={`${server.name} channels`}>
      <Menu.Root>
        <Menu.Trigger className="server-header">
          <span className="server-header-name">{server.name}</span>
          <ChevronDown size={16} aria-hidden="true" />
        </Menu.Trigger>
        <Menu.Portal>
          <Menu.Positioner sideOffset={4} align="start">
            <Menu.Popup className="menu-popup">
              <Menu.Item className="menu-item" onClick={() => setDialog('invite')}>
                <UserPlus size={15} aria-hidden="true" /> Invite people
              </Menu.Item>
              {canModerate(server.myRole) ? (
                <Menu.Item className="menu-item" onClick={() => setDialog('channel')}>
                  <Plus size={15} aria-hidden="true" /> Create channel
                </Menu.Item>
              ) : null}
              <Menu.Separator className="menu-separator" />
              <Menu.Item className="menu-item menu-item-danger" onClick={() => setDialog(isOwner ? 'delete' : 'leave')}>
                {isOwner ? <Trash2 size={15} aria-hidden="true" /> : <LogOut size={15} aria-hidden="true" />}
                {isOwner ? 'Delete server' : 'Leave server'}
              </Menu.Item>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>

      <div className="channel-list">
        <div className="channel-group-title">
          <span>Text channels</span>
          {canModerate(server.myRole) ? (
            <button type="button" className="icon-button" aria-label="Create channel" title="Create channel"
              onClick={() => setDialog('channel')}>
              <Plus size={15} aria-hidden="true" />
            </button>
          ) : null}
        </div>
        <ul>
          {server.channels.filter((channel) => channel.kind === 'TEXT').map((channel) => {
            const state = unread.data?.byChannel.get(channel.id)
            return (
              <li key={channel.id}>
                <NavLink className={`channel-link${state?.unreadCount ? ' channel-link-unread' : ''}`}
                  to={`/app/servers/${server.id}/channels/${channel.id}`}>
                  <Hash size={16} aria-hidden="true" /> {channel.name}
                  {state?.mentionCount ? (
                    <span className="mention-badge" aria-label={`${state.mentionCount} mentions`}>
                      {badgeCount(state.mentionCount)}
                    </span>
                  ) : null}
                </NavLink>
              </li>
            )
          })}
        </ul>
        <VoiceChannelList serverId={server.id} channels={server.channels.filter((channel) => channel.kind === 'VOICE')} />
      </div>

      <VoicePanel />
      <UserBar />

      <InviteDialog serverId={server.id} serverName={server.name} open={dialog === 'invite'}
        onOpenChange={(open) => setDialog(open ? 'invite' : null)} />
      <CreateChannelDialog serverId={server.id} open={dialog === 'channel'}
        onOpenChange={(open) => setDialog(open ? 'channel' : null)} />
      <Modal open={dialog === 'leave' || dialog === 'delete'}
        onOpenChange={(open) => { if (!open) { setDialog(null); drop.reset() } }}
        title={isOwner ? `Delete ${server.name}?` : `Leave ${server.name}?`}
        description={isOwner
          ? 'All channels, members and invites will be removed. This cannot be undone.'
          : 'You will need a new invite to come back.'}>
        <div className="modal-form">
          <p className="modal-error" role="alert">{drop.error ? messageForError(drop.error) : null}</p>
          <div className="modal-actions">
            <button type="button" className="btn" onClick={() => setDialog(null)}>Cancel</button>
            <button type="button" className="btn btn-danger" disabled={drop.isPending} onClick={confirmDrop}>
              {isOwner ? 'Delete server' : 'Leave server'}
            </button>
          </div>
        </div>
      </Modal>
    </aside>
  )
}
