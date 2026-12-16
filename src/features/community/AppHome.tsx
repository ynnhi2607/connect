import { type FormEvent, useState } from 'react'
import { Navigate, useNavigate } from 'react-router'
import { FullPageStatus } from '@/shared/ui/FullPageStatus'
import { useSession } from '@/features/auth/api'
import { useServers } from './api'
import { CreateServerDialog } from './components/CreateServerDialog'
import { UserBar } from './components/UserBar'
import { tokenFromInput } from './utils'

/** /app: open the first server, or help a new user create or join one. */
export function Component() {
  const servers = useServers()
  const { data: user } = useSession()
  const [creating, setCreating] = useState(false)
  const [invite, setInvite] = useState('')
  const [inviteError, setInviteError] = useState<string | null>(null)
  const navigate = useNavigate()

  if (servers.isPending) return <FullPageStatus>Finding your servers…</FullPageStatus>
  const first = servers.data?.[0]
  if (first) return <Navigate to={`/app/servers/${first.id}`} replace />

  function handleJoin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const token = tokenFromInput(invite)
    if (!token) {
      setInviteError('Paste an invite link like https://…/invite/abc123')
      return
    }
    navigate(`/invite/${token}`)
  }

  return (
    <main className="empty-state">
      <div className="empty-card">
        <p className="community-eyebrow">Welcome{user ? `, ${user.displayName}` : ''}</p>
        <h1>Find your <em>people.</em></h1>
        <p className="empty-copy">Create a server for your friends or community, or join one with an invite link.</p>
        <button type="button" className="btn btn-primary" onClick={() => setCreating(true)}>Create a server</button>
        <form className="modal-form" onSubmit={handleJoin}>
          <label>
            Have an invite?
            <input value={invite} onChange={(event) => { setInvite(event.target.value); setInviteError(null) }}
              placeholder="https://…/invite/…" />
          </label>
          <p className="modal-error" role="alert">{inviteError}</p>
          <div className="modal-actions">
            <button type="submit" className="btn" disabled={!invite.trim()}>Join server</button>
          </div>
        </form>
      </div>
      <div className="empty-user"><UserBar /></div>
      <CreateServerDialog open={creating} onOpenChange={setCreating} />
    </main>
  )
}
