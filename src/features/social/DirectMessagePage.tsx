import { useState } from 'react'
import { Menu } from '@base-ui/react/menu'
import { AtSign, ChevronDown, LogOut, UserPlus, Users } from 'lucide-react'
import { Navigate, useNavigate, useParams } from 'react-router'
import { useSession } from '@/features/auth/api'
import { CallButtons } from '@/features/calls/components/CallButtons'
import { MobileNavButton } from '@/features/community/components/MobileNavButton'
import { ChannelChat } from '@/features/messaging/ChannelChat'
import { isApiError } from '@/shared/api/problem'
import { messageForError } from '@/shared/api/messages'
import { Modal } from '@/shared/ui/Modal'
import { conversationName, useAddParticipant, useDm, useRelationships, useRemoveParticipant } from './api'
import { FriendPicker } from './components/FriendPicker'
import { toggled } from './components/toggled'

const MAX_GROUP_SIZE = 10

/** /app/dms/:channelId — a 1:1 or group conversation; messages work exactly like a channel. */
export function Component() {
  const { channelId = '' } = useParams()
  const dm = useDm(channelId)
  const { data: me } = useSession()
  const [dialog, setDialog] = useState<'add' | 'leave' | null>(null)
  const leave = useRemoveParticipant(channelId)
  const navigate = useNavigate()

  if (dm.isPending) return <div className="server-loading wide-main" role="status">Loading conversation…</div>
  if (dm.isError) {
    // Left, removed or never a participant.
    if (isApiError(dm.error, 404)) return <Navigate to="/app" replace />
    return <div className="server-loading wide-main" role="alert">{messageForError(dm.error)}</div>
  }

  const name = conversationName(dm.data, me?.id)
  const isGroup = dm.data.kind === 'GROUP_DM'

  return (
    <main className="channel-view wide-main" aria-labelledby="channel-title">
      <header className="channel-header">
        <MobileNavButton />
        {isGroup ? <Users size={20} aria-hidden="true" /> : <AtSign size={20} aria-hidden="true" />}
        <h1 id="channel-title">{name}</h1>
        {!isGroup ? (
          <CallButtons channelId={channelId} peerName={name} />
        ) : null}
        {isGroup ? (
          <Menu.Root>
            <Menu.Trigger className="icon-button" aria-label="Group options">
              <ChevronDown size={16} aria-hidden="true" />
            </Menu.Trigger>
            <Menu.Portal>
              <Menu.Positioner sideOffset={4} align="start">
                <Menu.Popup className="menu-popup">
                  <Menu.Item className="menu-item" onClick={() => setDialog('add')}>
                    <UserPlus size={15} aria-hidden="true" /> Add friends
                  </Menu.Item>
                  <Menu.Separator className="menu-separator" />
                  <Menu.Item className="menu-item menu-item-danger" onClick={() => setDialog('leave')}>
                    <LogOut size={15} aria-hidden="true" /> Leave group
                  </Menu.Item>
                </Menu.Popup>
              </Menu.Positioner>
            </Menu.Portal>
          </Menu.Root>
        ) : null}
        {isGroup ? (
          <span className="channel-header-meta">
            {dm.data.participants.map((person) => person.displayName).join(', ')}
          </span>
        ) : null}
      </header>
      <ChannelChat key={channelId} channelId={channelId} channelName={name} direct />

      {isGroup ? (
        <AddPeopleDialog channelId={channelId} memberIds={dm.data.participants.map((p) => p.id)}
          open={dialog === 'add'} onOpenChange={(open) => setDialog(open ? 'add' : null)} />
      ) : null}
      <Modal open={dialog === 'leave'} onOpenChange={(open) => { if (!open) { setDialog(null); leave.reset() } }}
        title={`Leave ${name}?`} description="You will stop receiving its messages. A member can add you back.">
        <div className="modal-form">
          <p className="modal-error" role="alert">{leave.error ? messageForError(leave.error) : null}</p>
          <div className="modal-actions">
            <button type="button" className="btn" onClick={() => setDialog(null)}>Cancel</button>
            <button type="button" className="btn btn-danger" disabled={leave.isPending || !me}
              onClick={() => me && leave.mutate(me.id, { onSuccess: () => navigate('/app', { replace: true }) })}>
              Leave group
            </button>
          </div>
        </div>
      </Modal>
    </main>
  )
}

function AddPeopleDialog({ channelId, memberIds, open, onOpenChange }: {
  channelId: string
  memberIds: string[]
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const relationships = useRelationships()
  const add = useAddParticipant(channelId)
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const candidates = (relationships.data ?? [])
    .filter((r) => r.type === 'FRIEND' && !memberIds.includes(r.user.id))
    .map((r) => r.user)
  const room = MAX_GROUP_SIZE - memberIds.length

  function close(next: boolean) {
    if (!next) {
      setSelected(new Set())
      add.reset()
    }
    onOpenChange(next)
  }

  async function submit() {
    for (const userId of selected) await add.mutateAsync(userId)
    close(false)
  }

  return (
    <Modal open={open} onOpenChange={close} title="Add friends" description={`${room} more can join this group.`}>
      <div className="modal-form">
        <FriendPicker friends={candidates} selected={selected} onToggle={(id) => setSelected(toggled(selected, id))} />
        <p className="modal-error" role="alert">{add.error ? messageForError(add.error) : null}</p>
        <div className="modal-actions">
          <button type="button" className="btn" onClick={() => close(false)}>Cancel</button>
          <button type="button" className="btn btn-primary"
            disabled={selected.size === 0 || selected.size > room || add.isPending} onClick={() => void submit()}>
            Add
          </button>
        </div>
      </div>
    </Modal>
  )
}
