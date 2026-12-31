import { type FormEvent, type ReactNode, useState } from 'react'
import { AlertCircle, Ban, Check, CheckCircle2, UserMinus, UserPlus, Users, X } from 'lucide-react'
import { useNavigate } from 'react-router'
import { useSession } from '@/features/auth/api'
import { useServers } from '@/features/community/api'
import { MobileNavButton } from '@/features/community/components/MobileNavButton'
import { ServerOnboarding } from '@/features/community/components/ServerOnboarding'
import { usePresenceLookup } from '@/shared/realtime/context'
import { Avatar } from '@/shared/ui/Avatar'
import { messageForError } from '@/shared/api/messages'
import { Modal } from '@/shared/ui/Modal'
import {
  type RelationshipView,
  useOpenDm,
  useRelationships,
  useRemoveRelationship,
  useSendFriendRequest,
  useSetRelationship,
} from './api'

type Tab = 'online' | 'all' | 'pending' | 'blocked'

const TABS: { id: Tab; label: string }[] = [
  { id: 'online', label: 'Online' },
  { id: 'all', label: 'All' },
  { id: 'pending', label: 'Pending' },
  { id: 'blocked', label: 'Blocked' },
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
  const [adding, setAdding] = useState(false)
  const relationships = useRelationships()
  const servers = useServers()
  const presenceOf = usePresenceLookup()
  const all = relationships.data ?? []
  const incoming = all.filter((r) => r.type === 'INCOMING').length

  const visible = all.filter((r) =>
    tab === 'online' ? r.type === 'FRIEND' && presenceOf(r.user.id) === 'online'
      : tab === 'all' ? r.type === 'FRIEND' : tab === 'pending' ? r.type === 'INCOMING' || r.type === 'OUTGOING'
      : r.type === 'BLOCKED')

  return (
    <main className="channel-view wide-main" aria-labelledby="friends-title">
      <header className="channel-header friends-header">
        <MobileNavButton />
        <span className="friends-title">
          <Users size={20} aria-hidden="true" />
          <h1 id="friends-title">Friends</h1>
        </span>
        <nav className="friends-tabs" aria-label="Friends">
          {TABS.map(({ id, label }) => (
            <button key={id} type="button" aria-pressed={tab === id} className="friends-tab" onClick={() => setTab(id)}>
              {label}
              {id === 'pending' && incoming > 0 ? <span className="badge" aria-label={`${incoming} incoming`}>{incoming}</span> : null}
            </button>
          ))}
        </nav>
        <button type="button" className="btn btn-primary btn-sm friends-add-tab" aria-label="Add friend"
          onClick={() => setAdding(true)}>
          <UserPlus aria-hidden="true" />
          <span className="friends-add-label">Add friend</span>
        </button>
      </header>

      <div className="friends-body">
        {servers.data?.length === 0 ? <ServerOnboarding /> : null}
        <RelationshipList items={visible} loading={relationships.isPending} title={LIST_TITLES[tab]}
          onAdd={tab === 'all' || tab === 'online' ? () => setAdding(true) : undefined}
          empty={tab === 'online' ? 'Nobody is online right now.' : tab === 'all' ? 'No friends yet. Add someone by their username.'
            : tab === 'pending' ? 'No pending requests.' : 'You have not blocked anyone.'} />
      </div>
      <AddFriendDialog open={adding} onOpenChange={setAdding} />
    </main>
  )
}

const LIST_TITLES: Record<Tab, string> = {
  online: 'Online',
  all: 'All friends',
  pending: 'Pending',
  blocked: 'Blocked',
}

function AddFriendDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const [username, setUsername] = useState('')
  const send = useSendFriendRequest()
  const { data: me } = useSession()

  function close(next: boolean) {
    if (!next) {
      setUsername('')
      send.reset()
    }
    onOpenChange(next)
  }

  function submit(event: FormEvent) {
    event.preventDefault()
    const handle = username.trim().replace(/^@/, '')
    if (!handle) return
    send.mutate(handle, { onSuccess: () => setUsername('') })
  }

  const result = send.data
  return (
    <Modal open={open} onOpenChange={close} title="Add a friend"
      description="Type their username and we'll send them a friend request.">
      <form className="modal-form" onSubmit={submit}>
        <div className="add-friend-input">
          <div className="field" data-invalid={send.isError}>
            <span className="field-prefix" aria-hidden="true">@</span>
            <input aria-label="Username" placeholder="username" value={username} autoComplete="off" spellCheck={false}
              autoFocus onChange={(event) => { setUsername(event.target.value); send.reset() }} />
          </div>
          <p className={`feedback ${send.isError ? 'feedback-error' : 'feedback-success'}`} role="status">
            {send.isError ? <><AlertCircle aria-hidden="true" />{messageForError(send.error)}</>
              : result ? (
                <><CheckCircle2 aria-hidden="true" />
                  {result.type === 'FRIEND' ? `You are now friends with ${result.user.displayName}.`
                    : `Friend request sent to ${result.user.displayName}.`}</>
              ) : null}
          </p>
        </div>
        {me ? <p className="add-friend-me">Your username is <strong>@{me.username}</strong>. Share it so friends can add you.</p> : null}
        <div className="modal-actions">
          <button type="button" className="btn" onClick={() => close(false)}>Close</button>
          <button type="submit" className="btn btn-primary" disabled={!username.trim() || send.isPending}>
            Send friend request
          </button>
        </div>
      </form>
    </Modal>
  )
}

function RelationshipList({ items, loading, empty, title, onAdd }: {
  items: RelationshipView[]
  loading: boolean
  empty: string
  title: string
  onAdd?: () => void
}) {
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
      {error ? <p className="feedback feedback-error" role="alert"><AlertCircle aria-hidden="true" />{messageForError(error)}</p> : null}
      {items.length === 0 ? (
        <div className="friends-empty">
          <span className="add-friend-icon" aria-hidden="true"><Users /></span>
          <p>{empty}</p>
          {onAdd ? (
            <button type="button" className="btn btn-primary" onClick={onAdd}>
              <UserPlus aria-hidden="true" /> Add someone
            </button>
          ) : null}
        </div>
      ) : (
        <>
        <h2 className="friends-count">{title} — {items.length}</h2>
        <ul className="relationship-list">
          {items.map(({ user, type }) => (
            <li key={user.id} className={`relationship-row${type === 'FRIEND' ? ' relationship-row-open' : ''}`}>
              {/* A friend's whole row opens the conversation; other rows only show who it is. */}
              {type === 'FRIEND' ? (
                <button type="button" className="relationship-open" aria-label={`Message ${user.displayName}`}
                  title={`Message ${user.displayName}`} onClick={() => message(user.id)}>
                  <RelationshipWho user={user} type={type} />
                </button>
              ) : (
                <span className="relationship-open"><RelationshipWho user={user} type={type} /></span>
              )}
              <span className="relationship-actions">
                {type === 'FRIEND' ? (
                  <>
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
                    <Action label={`Accept ${user.displayName}`} success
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
                  <button type="button" className="btn btn-sm" onClick={() => remove.mutate(user.id)}>Unblock</button>
                ) : null}
              </span>
            </li>
          ))}
        </ul>
        </>
      )}
    </>
  )
}

function RelationshipWho({ user, type }: Pick<RelationshipView, 'user' | 'type'>) {
  return (
    <>
      <Avatar name={user.displayName} userId={type === 'FRIEND' ? user.id : undefined} photoOf={user.id} />
      <span className="relationship-who">
        <span className="relationship-name">{user.displayName}</span>
        <span className="relationship-meta">@{user.username} · {DESCRIPTIONS[type]}</span>
      </span>
    </>
  )
}

function Action({ label, onClick, danger, success, children }: {
  label: string
  onClick: () => void
  danger?: boolean
  success?: boolean
  children: ReactNode
}) {
  const tone = danger ? ' round-action-danger' : success ? ' round-action-success' : ''
  return (
    <button type="button" className={`round-action${tone}`}
      aria-label={label} title={label} onClick={onClick}>
      {children}
    </button>
  )
}
