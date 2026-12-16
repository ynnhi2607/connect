import { useQuery } from '@tanstack/react-query'
import { Link, useNavigate, useParams } from 'react-router'
import { messageForError } from '@/shared/api/messages'
import { FullPageStatus } from '@/shared/ui/FullPageStatus'
import { invitePreviewQuery, useJoinInvite } from './api'
import { initials } from './utils'
import './community.css'

/** /invite/:token — preview the server, then join. Signed-out visitors come back here after login. */
export function Component() {
  const { token = '' } = useParams()
  const preview = useQuery(invitePreviewQuery(token))
  const join = useJoinInvite()
  const navigate = useNavigate()

  if (preview.isPending) return <FullPageStatus>Opening invite…</FullPageStatus>

  function handleJoin() {
    join.mutate(token, { onSuccess: (result) => navigate(`/app/servers/${result.serverId}`, { replace: true }) })
  }

  return (
    <main className="empty-state">
      <div className="empty-card invite-card">
        {preview.isError ? (
          <>
            <h1>Invite <em>unavailable</em></h1>
            <p className="empty-copy" role="alert">{messageForError(preview.error)}</p>
            <Link className="btn" to="/app">Back to your servers</Link>
          </>
        ) : (
          <>
            <p className="community-eyebrow">You have been invited to join</p>
            <span className="invite-icon" aria-hidden="true">{initials(preview.data.serverName)}</span>
            <h1>{preview.data.serverName}</h1>
            <p className="empty-copy">{preview.data.memberCount} {preview.data.memberCount === 1 ? 'member' : 'members'}</p>
            {preview.data.alreadyMember ? (
              <Link className="btn btn-primary" to={`/app/servers/${preview.data.serverId}`}>Open server</Link>
            ) : (
              <button type="button" className="btn btn-primary" onClick={handleJoin} disabled={join.isPending}>
                Accept invite
              </button>
            )}
            <p className="modal-error" role="alert">{join.error ? messageForError(join.error) : null}</p>
          </>
        )}
      </div>
    </main>
  )
}
