import { type FormEvent, useState } from 'react'
import { Check, Copy, Search } from 'lucide-react'
import { useRelationships } from '@/features/social/api'
import { messageForError } from '@/shared/api/messages'
import { Avatar } from '@/shared/ui/Avatar'
import { Modal } from '@/shared/ui/Modal'
import { useCreateInvite, useMembers, useSendInvite } from '../api'
import { inviteUrl } from '../utils'

const EXPIRY_OPTIONS = [
  { hours: 1, label: '1 hour' },
  { hours: 24, label: '1 day' },
  { hours: 168, label: '7 days' },
  { hours: 720, label: '30 days' },
]
const USE_OPTIONS = [0, 1, 5, 10, 25, 100]
/** Invites sent to friends from the list: valid for a week, any number of uses. */
const FRIEND_INVITE = { expiresInHours: 168, maxUses: 0 }

type Props = { serverId: string; serverName: string; open: boolean; onOpenChange: (open: boolean) => void }

export function InviteDialog({ serverId, serverName, open, onOpenChange }: Props) {
  const [expiresInHours, setExpiresInHours] = useState(24)
  const [maxUses, setMaxUses] = useState(0)
  const [copied, setCopied] = useState(false)
  const [linkOptions, setLinkOptions] = useState(false)
  const createInvite = useCreateInvite(serverId)
  const link = createInvite.data ? inviteUrl(createInvite.data.token) : null

  function close(next: boolean) {
    onOpenChange(next)
    if (!next) {
      createInvite.reset()
      setCopied(false)
      setLinkOptions(false)
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    createInvite.mutate({ expiresInHours, maxUses })
  }

  async function copy() {
    if (!link) return
    await navigator.clipboard.writeText(link)
    setCopied(true)
  }

  return (
    <Modal open={open} onOpenChange={close} title={`Invite people to ${serverName}`}
      description="Send an invite to a friend, or share a link with anyone.">
      <FriendInvites serverId={serverId} serverName={serverName} open={open} />

      <div className="invite-link-section">
        <h3 className="invite-section-title">Or share an invite link</h3>
        {link ? (
          <div className="modal-form">
            <label>
              Invite link (shown only once)
              <input readOnly value={link} onFocus={(event) => event.currentTarget.select()} aria-label="Invite link" />
            </label>
            <div className="modal-actions">
              <button type="button" className="btn" onClick={() => createInvite.reset()}>New link</button>
              <button type="button" className="btn btn-primary" onClick={copy}>
                {copied ? <><Check size={14} aria-hidden="true" /> Copied</> : <><Copy size={14} aria-hidden="true" /> Copy</>}
              </button>
            </div>
          </div>
        ) : linkOptions ? (
          <form className="modal-form" onSubmit={handleSubmit}>
            <label>
              Expire after
              <select value={expiresInHours} onChange={(event) => setExpiresInHours(Number(event.target.value))}>
                {EXPIRY_OPTIONS.map((option) => <option key={option.hours} value={option.hours}>{option.label}</option>)}
              </select>
            </label>
            <label>
              Max number of uses
              <select value={maxUses} onChange={(event) => setMaxUses(Number(event.target.value))}>
                {USE_OPTIONS.map((uses) => (
                  <option key={uses} value={uses}>{uses === 0 ? 'No limit' : `${uses} ${uses === 1 ? 'use' : 'uses'}`}</option>
                ))}
              </select>
            </label>
            <p className="modal-error" role="alert">{createInvite.error ? messageForError(createInvite.error) : null}</p>
            <div className="modal-actions">
              <button type="button" className="btn" onClick={() => close(false)}>Cancel</button>
              <button type="submit" className="btn btn-primary" disabled={createInvite.isPending}>Generate link</button>
            </div>
          </form>
        ) : (
          <div className="modal-form">
            <div className="modal-actions">
              <button type="button" className="btn" onClick={() => close(false)}>Done</button>
              <button type="button" className="btn btn-primary" onClick={() => setLinkOptions(true)}>Create invite link</button>
            </div>
          </div>
        )}
      </div>
    </Modal>
  )
}

/** Friends who are not in the server yet, each with an Invite button that sends the link by DM. */
function FriendInvites({ serverId, serverName, open }: { serverId: string; serverName: string; open: boolean }) {
  const relationships = useRelationships()
  const members = useMembers(serverId)
  const createInvite = useCreateInvite(serverId)
  const send = useSendInvite()
  const [query, setQuery] = useState('')
  const [sent, setSent] = useState<Set<string>>(new Set())
  const [sending, setSending] = useState<string | null>(null)
  const [token, setToken] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  if (!open) return null

  const memberIds = new Set((members.data ?? []).map((member) => member.userId))
  const needle = query.trim().toLowerCase().replace(/^@/, '')
  const friends = (relationships.data ?? [])
    .filter((relationship) => relationship.type === 'FRIEND' && !memberIds.has(relationship.user.id))
    .map((relationship) => relationship.user)
    .filter((user) => !needle || user.displayName.toLowerCase().includes(needle) || user.username.includes(needle))

  async function invite(userId: string) {
    setSending(userId)
    setError(null)
    try {
      // One link per dialog session, shared by every friend invited from it.
      const inviteToken = token ?? (await createInvite.mutateAsync(FRIEND_INVITE)).token
      setToken(inviteToken)
      await send.mutateAsync({ userId, text: `Join me in ${serverName}! ${inviteUrl(inviteToken)}` })
      setSent((current) => new Set(current).add(userId))
    } catch (failure) {
      setError(messageForError(failure))
    } finally {
      setSending(null)
    }
  }

  return (
    <section className="invite-friends" aria-label="Invite friends">
      <div className="field invite-search">
        <Search size={16} aria-hidden="true" className="field-prefix" />
        <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search friends"
          aria-label="Search friends" />
      </div>
      {relationships.isSuccess && friends.length === 0 ? (
        <p className="invite-empty">{needle ? 'No friends match that search.' : 'All your friends are already here.'}</p>
      ) : (
        <ul className="invite-friend-list">
          {friends.map((friend) => {
            const done = sent.has(friend.id)
            return (
              <li key={friend.id}>
                <Avatar name={friend.displayName} userId={friend.id} small />
                <span className="invite-friend-who">
                  <strong>{friend.displayName}</strong>
                  <span>@{friend.username}</span>
                </span>
                <button type="button" className={`btn btn-sm${done ? '' : ' btn-primary'}`}
                  disabled={done || sending !== null} onClick={() => void invite(friend.id)}
                  aria-label={done ? `Invite sent to ${friend.displayName}` : `Invite ${friend.displayName}`}>
                  {done ? <><Check aria-hidden="true" /> Sent</> : sending === friend.id ? 'Sending…' : 'Invite'}
                </button>
              </li>
            )
          })}
        </ul>
      )}
      {error ? <p className="modal-error" role="alert">{error}</p> : null}
    </section>
  )
}
