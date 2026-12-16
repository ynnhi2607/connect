import { type FormEvent, useState } from 'react'
import { Check, Copy } from 'lucide-react'
import { messageForError } from '@/shared/api/messages'
import { Modal } from '@/shared/ui/Modal'
import { useCreateInvite } from '../api'
import { inviteUrl } from '../utils'

const EXPIRY_OPTIONS = [
  { hours: 1, label: '1 hour' },
  { hours: 24, label: '1 day' },
  { hours: 168, label: '7 days' },
  { hours: 720, label: '30 days' },
]
const USE_OPTIONS = [0, 1, 5, 10, 25, 100]

type Props = { serverId: string; serverName: string; open: boolean; onOpenChange: (open: boolean) => void }

export function InviteDialog({ serverId, serverName, open, onOpenChange }: Props) {
  const [expiresInHours, setExpiresInHours] = useState(24)
  const [maxUses, setMaxUses] = useState(0)
  const [copied, setCopied] = useState(false)
  const createInvite = useCreateInvite(serverId)
  const link = createInvite.data ? inviteUrl(createInvite.data.token) : null

  function close(next: boolean) {
    onOpenChange(next)
    if (!next) {
      createInvite.reset()
      setCopied(false)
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
      description="Anyone with the link can join until it expires or runs out of uses.">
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
      ) : (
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
      )}
    </Modal>
  )
}
