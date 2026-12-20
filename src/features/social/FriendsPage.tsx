import { type FormEvent, type ReactNode, useState } from 'react'
import { Ban, Check, MessageCircle, UserMinus, Users, X } from 'lucide-react'
import { useNavigate } from 'react-router'
import { useServers } from '@/features/community/api'
import { ServerOnboarding } from '@/features/community/components/ServerOnboarding'
import { usePresenceLookup } from '@/shared/realtime/context'
import { Avatar } from '@/shared/ui/Avatar'
import { messageForError } from '@/shared/api/messages'
import {
  type RelationshipView,
  useOpenDm,
  useRelationships,
  useRemoveRelationship,
  useSendFriendRequest,
  useSetRelationship,
} from './api'

type Tab = 'online' | 'all' | 'pending' | 'blocked' | 'add'

const TABS: { id: Tab; label: string }[] = [
  { id: 'online', label: 'Online' },
  { id: 'all', label: 'All' },
  { id: 'pending', label: 'Pending' },
  { id: 'blocked', label: 'Blocked' },
  { id: 'add', label: 'Add friend' },
]

const DESCRIPTIONS: Record<RelationshipView['type'], string> = {
  FRIEND: 'Friend',
  INCOMING: 'Incoming friend request',
  OUTGOING: 'Outgoing friend request',
  BLOCKED: 'Blocked',
}

/** /app: friends, requests and blocks, plus a way to start conversations. */
export function Component() {
  const [tab, setTab] = useState<Tab>('all')
  const relationships = useRelationships()
  const servers = useServers()
  const presenceOf = usePresenceLookup()
  const all = relationships.data ?? []
  const incoming = all.filter((r) => r.type === 'INCOMING').length

  const visible = all.filter((r) =>
    tab === 'online' ? r.type === 'FRIEND' && presenceOf(r.user.id) === 'online'
      : tab === 'all' ? r.type === 'FRIEND' : tab === 'pending' ? r.type === 'INCOMING' || r.type === 'OUTGOING'
      : tab === 'blocked' ? r.type === 'BLOCKED' : false)

  return (
    <main className="channel-view wide-main" aria-labelledby="friends-title">
      <header className="channel-header">
        <Users size={20} aria-hidden="true" />
        <h1 id="friends-title">Friends</h1>
        <nav className="friends-tabs" aria-label="Friends">
          {TABS.map(({ id, label }) => (
            <button key={id} type="button" aria-pressed={tab === id}
              className={`friends-tab${id === 'add' ? ' friends-tab-add' : ''}`} onClick={() => setTab(id)}>
              {label}
              {id === 'pending' && incoming > 0 ? <span className="badge" aria-label={`${incoming} incoming`}>{incoming}</span> : null}
            </button>
          ))}
        </nav>
      </header>

      <div className="friends-body">
        {servers.data?.length === 0 ? <ServerOnboarding /> : null}
        {tab === 'add' ? <AddFriendForm /> : (
          <RelationshipList items={visible} loading={relationships.isPending}
            empty={tab === 'online' ? 'Nobody is online right now.' : tab === 'all' ? 'No friends yet. Add someone by their username.'
              : tab === 'pending' ? 'No pending requests.' : 'You have not blocked anyone.'} />
        )}
      </div>
    </main>
  )
}

function AddFriendForm() {
  const [username, setUsername] = useState('')
  const send = useSendFriendRequest()

  function submit(event: FormEvent) {
    event.preventDefault()
    if (!username.trim()) return
    send.mutate(username.trim(), { onSuccess: () => setUsername('') })
  }

  const result = send.data
  return (
    <form className="add-friend" onSubmit={submit}>
      <h2>Add friend</h2>
      <p className="empty-copy">You can add friends with their username.</p>
      <div className="add-friend-row">
        <input aria-label="Username" placeholder="username" value={username}
          onChange={(event) => { setUsername(event.target.value); send.reset() }} />
        <button type="submit" className="btn btn-primary" disabled={!username.trim() || send.isPending}>
          Send friend request
        </button>
      </div>
      <p className={send.isError ? 'modal-error' : 'add-friend-success'} role="status">
        {send.isError ? messageForError(send.error)
          : result?.type === 'FRIEND' ? `You are now friends with ${result.user.displayName}.`
            : result ? `Friend request sent to ${result.user.displayName}.` : null}
      </p>
    </form>
  )
}

function RelationshipList({ items, loading, empty }: { items: RelationshipView[]; loading: boolean; empty: string }) {
  const setRelationship = useSetRelationship()
  const remove = useRemoveRelationship()
  const openDm = useOpenDm()
  const navigate = useNavigate()
  const error = setRelationship.error ?? remove.error ?? openDm.error

  if (loading) return <p className="timeline-status" role="status">Loading friends…</p>

  function message(userId: string) {
    openDm.mutate(userId, { onSuccess: (dm) => navigate(`/app/dms/${dm.id}`) })
  }

  return (
    <>
      {error ? <p className="modal-error" role="alert">{messageForError(error)}</p> : null}
      {items.length === 0 ? <p className="dm-empty">{empty}</p> : (
        <ul className="relationship-list">
          {items.map(({ user, type }) => (
            <li key={user.id} className="relationship-row">
              <Avatar name={user.displayName} userId={type === 'FRIEND' ? user.id : undefined} />
              <span className="relationship-who">
                <span className="relationship-name">{user.displayName}</span>
                <span className="relationship-meta">@{user.username} · {DESCRIPTIONS[type]}</span>
              </span>
              <span className="relationship-actions">
                {type === 'FRIEND' ? (
                  <>
                    <Action label={`Message ${user.displayName}`} onClick={() => message(user.id)}>
                      <MessageCircle size={16} aria-hidden="true" />
                    </Action>
                    <Action label={`Remove ${user.displayName}`} onClick={() => remove.mutate(user.id)}>
                      <UserMinus size={16} aria-hidden="true" />
                    </Action>
                    <Action label={`Block ${user.displayName}`} danger
                      onClick={() => setRelationship.mutate({ userId: user.id, type: 'BLOCKED' })}>
                      <Ban size={16} aria-hidden="true" />
                    </Action>
                  </>
                ) : null}
                {type === 'INCOMING' ? (
                  <>
                    <Action label={`Accept ${user.displayName}`}
                      onClick={() => setRelationship.mutate({ userId: user.id, type: 'FRIEND' })}>
                      <Check size={16} aria-hidden="true" />
                    </Action>
                    <Action label={`Decline ${user.displayName}`} danger onClick={() => remove.mutate(user.id)}>
                      <X size={16} aria-hidden="true" />
                    </Action>
                  </>
                ) : null}
                {type === 'OUTGOING' ? (
                  <Action label={`Cancel request to ${user.displayName}`} onClick={() => remove.mutate(user.id)}>
                    <X size={16} aria-hidden="true" />
                  </Action>
                ) : null}
                {type === 'BLOCKED' ? (
                  <button type="button" className="btn" onClick={() => remove.mutate(user.id)}>Unblock</button>
                ) : null}
              </span>
            </li>
          ))}
        </ul>
      )}
    </>
  )
}

function Action({ label, onClick, danger, children }: {
  label: string
  onClick: () => void
  danger?: boolean
  children: ReactNode
}) {
  return (
    <button type="button" className={`icon-button round-action${danger ? ' icon-button-danger' : ''}`}
      aria-label={label} title={label} onClick={onClick}>
      {children}
    </button>
  )
}
