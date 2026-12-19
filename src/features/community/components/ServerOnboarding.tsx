import { type FormEvent, useState } from 'react'
import { useNavigate } from 'react-router'
import { useSession } from '@/features/auth/api'
import { tokenFromInput } from '../utils'
import { CreateServerDialog } from './CreateServerDialog'

/** Shown on the home page while the user belongs to no server: create one or join with an invite. */
export function ServerOnboarding() {
  const { data: user } = useSession()
  const [creating, setCreating] = useState(false)
  const [invite, setInvite] = useState('')
  const [inviteError, setInviteError] = useState<string | null>(null)
  const navigate = useNavigate()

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
    <section className="onboarding-card" aria-labelledby="onboarding-title">
      <p className="community-eyebrow">Welcome{user ? `, ${user.displayName}` : ''}</p>
      <h2 id="onboarding-title">Find your <em>people.</em></h2>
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
      <CreateServerDialog open={creating} onOpenChange={setCreating} />
    </section>
  )
}
