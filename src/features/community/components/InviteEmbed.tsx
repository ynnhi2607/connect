import { useQuery } from '@tanstack/react-query'
import { useNavigate } from 'react-router'
import { messageForError } from '@/shared/api/messages'
import { invitePreviewQuery, useJoinInvite } from '../api'
import { initials } from '../utils'

const INVITE_LINK = /https?:\/\/[^\s/]+\/invite\/([A-Za-z0-9_-]{8,64})/g
const MAX_EMBEDS = 2

/** Invite tokens linked in a message, in order, without duplicates. */
function inviteTokens(body: string): string[] {
  return [...new Set(Array.from(body.matchAll(INVITE_LINK), (match) => match[1]))].slice(0, MAX_EMBEDS)
}

/** Join cards for every invite link in a message, like Discord's invite embeds. */
export function InviteEmbeds({ body }: { body: string }) {
  const tokens = inviteTokens(body)
  if (tokens.length === 0) return null
  return <>{tokens.map((token) => <InviteEmbed key={token} token={token} />)}</>
}

function InviteEmbed({ token }: { token: string }) {
  const preview = useQuery(invitePreviewQuery(token))
  const join = useJoinInvite()
  const navigate = useNavigate()

  if (preview.isPending) return <div className="invite-embed invite-embed-loading" aria-hidden="true" />

  if (preview.isError) {
    return (
      <div className="invite-embed">
        <span className="invite-embed-icon invite-embed-icon-muted" aria-hidden="true">?</span>
        <span className="invite-embed-text">
          <small>Invite</small>
          <strong>This invite is no longer valid</strong>
        </span>
      </div>
    )
  }

  const { serverId, serverName, memberCount, alreadyMember } = preview.data
  return (
    <div className="invite-embed" role="group" aria-label={`Invite to ${serverName}`}>
      <span className="invite-embed-icon" aria-hidden="true">{initials(serverName)}</span>
      <span className="invite-embed-text">
        <small>You've been invited to join a server</small>
        <strong>{serverName}</strong>
        <span>{memberCount} {memberCount === 1 ? 'member' : 'members'}</span>
        {join.isError ? <span className="invite-embed-error" role="alert">{messageForError(join.error)}</span> : null}
      </span>
      {alreadyMember ? (
        <button type="button" className="btn btn-sm" onClick={() => navigate(`/app/servers/${serverId}`)}>Open</button>
      ) : (
        <button type="button" className="btn btn-primary btn-sm" disabled={join.isPending}
          onClick={() => join.mutate(token, { onSuccess: (result) => navigate(`/app/servers/${result.serverId}`) })}>
          Join
        </button>
      )}
    </div>
  )
}
