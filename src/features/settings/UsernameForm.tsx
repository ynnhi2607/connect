import { type FormEvent, useState } from 'react'
import { messageForError } from '@/shared/api/messages'
import { useChangeUsername } from './api'

/** Friends find you by this handle; 2-32 of a-z, 0-9, underscore and dot. */
export function UsernameForm({ current }: { current: string }) {
  const [value, setValue] = useState(current)
  const change = useChangeUsername()
  const unchanged = value.trim().toLowerCase() === current

  function submit(event: FormEvent) {
    event.preventDefault()
    if (!unchanged) change.mutate(value.trim())
  }

  return (
    <form className="settings-username" onSubmit={submit}>
      <label htmlFor="username">Username</label>
      <div className="settings-username-row">
        <span aria-hidden="true">@</span>
        <input id="username" value={value} maxLength={33} autoComplete="off"
          onChange={(event) => { setValue(event.target.value); change.reset() }} />
        <button type="submit" className="space-logout" disabled={unchanged || !value.trim() || change.isPending}>
          Save
        </button>
      </div>
      <p className="settings-message" role="status">
        {change.isError ? messageForError(change.error) : change.isSuccess ? 'Username saved.' : null}
      </p>
    </form>
  )
}
