import type { ReactNode } from 'react'
import { initials } from '@/features/community/utils'

const timeFormat = new Intl.DateTimeFormat(undefined, { hour: '2-digit', minute: '2-digit' })
const fullFormat = new Intl.DateTimeFormat(undefined, { dateStyle: 'full', timeStyle: 'short' })

type Props = {
  authorName: string
  createdAt?: string
  body: string
  /** First message of a run by the same author: shows avatar, name and time. */
  showHeader: boolean
  state?: 'sending' | 'failed'
  /** Formatted time of the last edit, if any. */
  edited?: string
  /** Hover actions, positioned at the top right of the message. */
  toolbar?: ReactNode
  children?: ReactNode
}

export function MessageItem({ authorName, createdAt, body, showHeader, state, edited, toolbar, children }: Props) {
  const date = createdAt ? new Date(createdAt) : null
  return (
    <li className={`message${showHeader ? ' message-first' : ''}${state ? ` message-${state}` : ''}`}>
      {showHeader ? (
        <span className="avatar message-avatar" aria-hidden="true">{initials(authorName)}</span>
      ) : null}
      <div className="message-content">
        {showHeader ? (
          <div className="message-meta">
            <span className="message-author">{authorName}</span>
            {date ? <time dateTime={date.toISOString()} title={fullFormat.format(date)}>{timeFormat.format(date)}</time> : null}
          </div>
        ) : null}
        {body ? (
          <p className="message-body">
            {body}
            {edited ? <span className="message-edited" title={`Edited ${edited}`}> (edited)</span> : null}
          </p>
        ) : null}
        {children}
      </div>
      {toolbar}
    </li>
  )
}
