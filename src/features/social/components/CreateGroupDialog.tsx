import { type FormEvent, useState } from 'react'
import { useNavigate } from 'react-router'
import { messageForError } from '@/shared/api/messages'
import { Modal } from '@/shared/ui/Modal'
import { useCreateGroup, useRelationships } from '../api'
import { FriendPicker } from './FriendPicker'
import { toggled } from './toggled'

/** Server limits: 3 to 10 people including the creator. */
const MIN_OTHERS = 2
const MAX_OTHERS = 9

export function CreateGroupDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const relationships = useRelationships()
  const create = useCreateGroup()
  const navigate = useNavigate()
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [name, setName] = useState('')
  const friends = (relationships.data ?? []).filter((r) => r.type === 'FRIEND').map((r) => r.user)
  const valid = selected.size >= MIN_OTHERS && selected.size <= MAX_OTHERS

  function close(next: boolean) {
    if (!next) {
      setSelected(new Set())
      setName('')
      create.reset()
    }
    onOpenChange(next)
  }

  function submit(event: FormEvent) {
    event.preventDefault()
    if (!valid) return
    create.mutate({ userIds: [...selected], name: name.trim() || undefined }, {
      onSuccess: (dm) => {
        close(false)
        navigate(`/app/dms/${dm.id}`)
      },
    })
  }

  return (
    <Modal open={open} onOpenChange={close} title="Create a group"
      description={`Pick ${MIN_OTHERS} to ${MAX_OTHERS} friends.`}>
      <form className="modal-form" onSubmit={submit}>
        <label>
          Group name (optional)
          <input value={name} maxLength={100} onChange={(event) => setName(event.target.value)} />
        </label>
        <FriendPicker friends={friends} selected={selected} onToggle={(id) => setSelected(toggled(selected, id))} />
        <p className="modal-error" role="alert">{create.error ? messageForError(create.error) : null}</p>
        <div className="modal-actions">
          <button type="button" className="btn" onClick={() => close(false)}>Cancel</button>
          <button type="submit" className="btn btn-primary" disabled={!valid || create.isPending}>Create group</button>
        </div>
      </form>
    </Modal>
  )
}
