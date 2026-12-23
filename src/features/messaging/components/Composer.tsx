import { type FormEvent, type KeyboardEvent, useRef, useState } from 'react'
import { SendHorizontal } from 'lucide-react'
import { MAX_MESSAGE_LENGTH } from '../api'

const COUNTER_THRESHOLD = MAX_MESSAGE_LENGTH - 200

/** Counts characters like the server does (code points, so an emoji is one character). */
const lengthOf = (text: string) => Array.from(text).length

/** @param label accessible name and placeholder, e.g. "Message #general" or "Message @Bob" */
export function Composer({ label, onSend, onTyping }: {
  label: string
  onSend: (body: string) => void
  /** Called on input while there is text (the caller throttles). */
  onTyping?: () => void
}) {
  const [text, setText] = useState('')
  const input = useRef<HTMLTextAreaElement>(null)
  const length = lengthOf(text.trim())
  const tooLong = length > MAX_MESSAGE_LENGTH

  function submit(event?: FormEvent) {
    event?.preventDefault()
    const body = text.trim()
    if (!body || tooLong) return
    onSend(body)
    setText('')
    input.current?.focus()
  }

  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    // Enter sends, Shift+Enter adds a line. While an IME is composing (e.g. Vietnamese Telex),
    // Enter confirms the composed text instead of sending.
    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault()
      submit()
    }
  }

  return (
    <form className="composer" onSubmit={submit}>
      <div className={`composer-box${tooLong ? ' composer-box-invalid' : ''}`}>
        <textarea
          ref={input}
          rows={1}
          value={text}
          onChange={(event) => {
            setText(event.target.value)
            if (event.target.value.trim()) onTyping?.()
          }}
          onKeyDown={handleKeyDown}
          placeholder={label}
          aria-label={label}
        />
        {length > COUNTER_THRESHOLD ? (
          <span className="composer-counter" aria-live="polite">{MAX_MESSAGE_LENGTH - length}</span>
        ) : null}
        <button type="submit" className="composer-send" aria-label="Send message" title="Send (Enter)"
          disabled={!text.trim() || tooLong}>
          <SendHorizontal size={18} aria-hidden="true" />
        </button>
      </div>
    </form>
  )
}
