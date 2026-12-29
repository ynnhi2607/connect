import { type FormEvent, useState } from 'react'
import { AlertCircle, CheckCircle2 } from 'lucide-react'
import { messageForError } from '@/shared/api/messages'
import { useChangeDisplayName } from './api'

const MAX_LENGTH = 80

/** The name everyone sees in chats, member lists and calls. */
export function DisplayNameForm({ current }: { current: string }) {
  const [value, setValue] = useState(current)
  const change = useChangeDisplayName()
  const trimmed = value.trim()
  const unchanged = trimmed === current

  function submit(event: FormEvent) {
    event.preventDefault()
    if (!unchanged && trimmed) change.mutate(trimmed)
  }

  return (
    <form className="settings-username" onSubmit={submit}>
      <label htmlFor="display-name">Display name</label>
      <div className="field" data-invalid={change.isError}>
        <input id="display-name" value={value} maxLength={MAX_LENGTH} autoComplete="name"
          onChange={(event) => { setValue(event.target.value); change.reset() }} />
        <button type="submit" className="btn btn-primary btn-sm" aria-label="Save display name" disabled={unchanged || !trimmed || change.isPending}>
          {change.isPending ? 'Saving…' : 'Save'}
        </button>
      </div>
      <p className="settings-hint">This is how you appear to everyone. Up to {MAX_LENGTH} characters.</p>
      <p className={`feedback ${change.isError ? 'feedback-error' : 'feedback-success'}`} role="status">
        {change.isError ? <><AlertCircle aria-hidden="true" />{messageForError(change.error)}</>
          : change.isSuccess ? <><CheckCircle2 aria-hidden="true" />Display name saved.</> : null}
      </p>
    </form>
  )
}
