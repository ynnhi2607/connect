import { type FormEvent, useState } from 'react'
import { useNavigate } from 'react-router'
import { isApiError } from '@/shared/api/problem'
import { messageForError } from '@/shared/api/messages'
import { Modal } from '@/shared/ui/Modal'
import { useCreateChannel } from '../api'
import { previewChannelName } from '../utils'

type Props = { serverId: string; open: boolean; onOpenChange: (open: boolean) => void }

export function CreateChannelDialog({ serverId, open, onOpenChange }: Props) {
  const [name, setName] = useState('')
  const createChannel = useCreateChannel(serverId)
  const navigate = useNavigate()

  function close(next: boolean) {
    onOpenChange(next)
    if (!next) {
      setName('')
      createChannel.reset()
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    createChannel.mutate(name, {
      onSuccess: (channel) => {
        close(false)
        navigate(`/app/servers/${serverId}/channels/${channel.id}`)
      },
    })
  }

  const error = createChannel.error
  const message = isApiError(error) && error.fieldErrors.name ? error.fieldErrors.name : error ? messageForError(error) : null

  return (
    <Modal open={open} onOpenChange={close} title="Create a channel">
      <form className="modal-form" onSubmit={handleSubmit}>
        <label>
          Channel name
          <input value={name} onChange={(event) => setName(event.target.value)} required maxLength={100}
            autoFocus placeholder="new-channel" />
        </label>
        {name.trim() ? <p className="modal-description">Will be created as #{previewChannelName(name)}</p> : null}
        <p className="modal-error" role="alert">{message}</p>
        <div className="modal-actions">
          <button type="button" className="btn" onClick={() => close(false)}>Cancel</button>
          <button type="submit" className="btn btn-primary" disabled={createChannel.isPending || !name.trim()}>
            Create channel
          </button>
        </div>
      </form>
    </Modal>
  )
}
