import { type KeyboardEvent, useState } from 'react'

type Props = {
  initial: string
  pending: boolean
  error: string | null
  onSave: (body: string) => void
  onCancel: () => void
}

/** Inline editor: Enter saves, Shift+Enter adds a line, Escape cancels (IME-safe like the composer). */
export function MessageEditor({ initial, pending, error, onSave, onCancel }: Props) {
  const [text, setText] = useState(initial)

  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === 'Escape') {
      event.preventDefault()
      onCancel()
    } else if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault()
      if (text.trim()) onSave(text.trim())
    }
  }

  return (
    <div className="message-editor">
      <textarea
        autoFocus
        value={text}
        onChange={(event) => setText(event.target.value)}
        onKeyDown={handleKeyDown}
        aria-label="Edit message"
        disabled={pending}
        onFocus={(event) => event.currentTarget.setSelectionRange(event.currentTarget.value.length, event.currentTarget.value.length)}
      />
      <p className="message-editor-hint">
        escape to <button type="button" className="link-button" onClick={onCancel}>cancel</button>
        {' · '}enter to <button type="button" className="link-button" onClick={() => text.trim() && onSave(text.trim())}>save</button>
      </p>
      {error ? <p className="message-failure" role="alert">{error}</p> : null}
    </div>
  )
}
