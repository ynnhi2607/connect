import { type FormEvent, useState } from 'react'
import { AlertCircle, Link2, Plus } from 'lucide-react'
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

      <div className="onboarding-options">
        <div className="onboarding-option">
          <span className="add-friend-icon" aria-hidden="true"><Plus /></span>
          <strong>Start your own</strong>
          <span>Channels, voice rooms and roles, ready in seconds.</span>
          <button type="button" className="btn btn-primary" onClick={() => setCreating(true)}>Create a server</button>
        </div>

        <form className="onboarding-option" onSubmit={handleJoin}>
          <span className="add-friend-icon" aria-hidden="true"><Link2 /></span>
          <label htmlFor="onboarding-invite"><strong>Have an invite?</strong></label>
          <span>Paste the link a friend sent you.</span>
          <div className="field" data-invalid={Boolean(inviteError)}>
            <input id="onboarding-invite" value={invite} placeholder="https://…/invite/…"
              onChange={(event) => { setInvite(event.target.value); setInviteError(null) }} />
            <button type="submit" className="btn btn-sm" disabled={!invite.trim()}>Join server</button>
          </div>
          <p className="feedback feedback-error" role="alert">
            {inviteError ? <><AlertCircle aria-hidden="true" />{inviteError}</> : null}
          </p>
        </form>
      </div>
      <CreateServerDialog open={creating} onOpenChange={setCreating} />
    </section>
  )
}
