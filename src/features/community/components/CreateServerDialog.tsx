import { type FormEvent, useState } from 'react'
import { useNavigate } from 'react-router'
import { messageForError } from '@/shared/api/messages'
import { Modal } from '@/shared/ui/Modal'
import { useCreateServer } from '../api'

export function CreateServerDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const [name, setName] = useState('')
  const createServer = useCreateServer()
  const navigate = useNavigate()

  function close(next: boolean) {
    onOpenChange(next)
    if (!next) {
      setName('')
      createServer.reset()
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    createServer.mutate(name, {
      onSuccess: (server) => {
        close(false)
        navigate(`/app/servers/${server.id}/channels/${server.channels[0].id}`)
      },
    })
  }

  return (
    <Modal open={open} onOpenChange={close} title="Create a server"
      description="A home for your people. You can invite them once it exists.">
      <form className="modal-form" onSubmit={handleSubmit}>
        <label>
          Server name
          <input value={name} onChange={(event) => setName(event.target.value)} required maxLength={100}
            autoFocus placeholder="e.g. Night owls" />
        </label>
        <p className="modal-error" role="alert">{createServer.error ? messageForError(createServer.error) : null}</p>
        <div className="modal-actions">
          <button type="button" className="btn" onClick={() => close(false)}>Cancel</button>
          <button type="submit" className="btn btn-primary" disabled={createServer.isPending || !name.trim()}>
            Create
          </button>
        </div>
      </form>
    </Modal>
  )
}
