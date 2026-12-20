import { Fragment, type ReactNode } from 'react'
import { MENTION } from '../mentions'

/** Message text with @mentions highlighted; a mention of the reader stands out more. */
export function MessageBody({ body, myUsername }: { body: string; myUsername?: string }) {
  const parts: ReactNode[] = []
  let last = 0
  for (const match of body.matchAll(MENTION)) {
    const start = (match.index ?? 0) + match[1].length
    const name = match[2].replace(/\.+$/, '')
    parts.push(body.slice(last, start))
    const isMe = name.toLowerCase() === myUsername
    parts.push(<span key={start} className={`mention${isMe ? ' mention-me' : ''}`}>@{name}</span>)
    last = start + 1 + name.length
  }
  parts.push(body.slice(last))
  return <>{parts.map((part, index) => <Fragment key={index}>{part}</Fragment>)}</>
}
