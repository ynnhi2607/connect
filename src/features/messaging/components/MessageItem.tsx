import type { ReactNode } from 'react'
import { useSession } from '@/features/auth/api'
import { avatarStyle, initials } from '@/features/community/utils'
import { mentions } from '../mentions'
import { MessageBody } from './MessageBody'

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
  const { data: me } = useSession()
  const mentionsMe = Boolean(me && body && mentions(body).includes(me.username))
  const date = createdAt ? new Date(createdAt) : null
  return (
    <li className={`message${showHeader ? ' message-first' : ''}${state ? ` message-${state}` : ''}${mentionsMe ? ' message-mentions-me' : ''}`}>
      {showHeader ? (
        <span className="avatar message-avatar" style={avatarStyle(authorName)} aria-hidden="true">{initials(authorName)}</span>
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
            <MessageBody body={body} myUsername={me?.username} />
            {edited ? <span className="message-edited" title={`Edited ${edited}`}> (edited)</span> : null}
          </p>
        ) : null}
        {children}
      </div>
      {toolbar}
    </li>
  )
}
