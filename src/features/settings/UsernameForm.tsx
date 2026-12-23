import { type FormEvent, useState } from 'react'
import { AlertCircle, CheckCircle2 } from 'lucide-react'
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
      <div className="field" data-invalid={change.isError}>
        <span className="field-prefix" aria-hidden="true">@</span>
        <input id="username" value={value} maxLength={33} autoComplete="off" spellCheck={false}
          onChange={(event) => { setValue(event.target.value); change.reset() }} />
        <button type="submit" className="btn btn-primary btn-sm"
          disabled={unchanged || !value.trim() || change.isPending}>
          {change.isPending ? 'Saving…' : 'Save'}
        </button>
      </div>
      <p className="settings-hint">2–32 characters: lowercase letters, numbers, dots and underscores.</p>
      <p className={`feedback ${change.isError ? 'feedback-error' : 'feedback-success'}`} role="status">
        {change.isError ? <><AlertCircle aria-hidden="true" />{messageForError(change.error)}</>
          : change.isSuccess ? <><CheckCircle2 aria-hidden="true" />Username saved.</> : null}
      </p>
    </form>
  )
}
