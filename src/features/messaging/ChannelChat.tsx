import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useInfiniteQuery } from '@tanstack/react-query'
import { AtSign, Hash } from 'lucide-react'
import { useSession } from '@/features/auth/api'
import { messageForError } from '@/shared/api/messages'
import { canModerate, type ServerRole } from '@/features/community/api'
import { useConnectionStatus } from '@/shared/realtime/context'
import { flatten, historyQuery, type MessageView, useMessageActions, useMessageOutbox } from './api'
import { CommittedMessage } from './components/CommittedMessage'
import { Composer } from './components/Composer'
import { MessageItem } from './components/MessageItem'
import { useChannelRealtime } from './useChannelRealtime'
import { useReadTracker } from './useReadTracker'
import { typingText, useTyping } from './useTyping'
import './messaging.css'

const GROUP_WINDOW_MS = 7 * 60_000
const NEAR_BOTTOM_PX = 120

/** A message starts a new visual group when the author changes or after a pause. */
function startsGroup(message: MessageView, previous: MessageView | undefined) {
  if (!previous || previous.authorId !== message.authorId) return true
  if (previous.kind === 'CALL' || message.kind === 'CALL') return true
  return Date.parse(message.createdAt) - Date.parse(previous.createdAt) > GROUP_WINDOW_MS
}

/** Timeline and composer of one channel. Mount with key={channelId} so state resets per channel. */
type Props = {
  channelId: string
  channelName: string
  /** Server channels only; direct messages have no server and nobody moderates them. */
  serverId?: string
  myRole?: ServerRole
  /** A direct message: shown as @name instead of #name. */
  direct?: boolean
}

export function ChannelChat({ channelId, serverId, channelName, myRole, direct = false }: Props) {
  const label = `${direct ? '@' : '#'}${channelName}`
  const history = useInfiniteQuery(historyQuery(channelId))
  const outbox = useMessageOutbox(channelId)
  const actions = useMessageActions(channelId)
  const { data: me } = useSession()
  useChannelRealtime(channelId, serverId, history.data?.pages[0]?.head, me?.id)
  const connection = useConnectionStatus()

  const messages = flatten(history.data)
  const scroller = useRef<HTMLElement>(null)
  const nearBottom = useRef(true)
  const [atBottom, setAtBottom] = useState(true)
  const beforeOlder = useRef<{ height: number; top: number } | null>(null)
  const rendered = messages.length + outbox.pending.length
  const latest = messages.at(-1)
  useReadTracker(channelId, latest?.seq, atBottom)
  const typing = useTyping(channelId, me?.id)
  const { stopped } = typing

  // Someone's message arrived: they are no longer typing.
  useEffect(() => {
    if (latest) stopped(latest.authorId)
  }, [latest, stopped])

  // Keep the reader's place: stay pinned to the bottom for new messages, and keep the viewport still
  // when older messages are inserted above.
  useLayoutEffect(() => {
    const element = scroller.current
    if (!element) return
    if (beforeOlder.current) {
      element.scrollTop = element.scrollHeight - beforeOlder.current.height + beforeOlder.current.top
      beforeOlder.current = null
    } else if (nearBottom.current) {
      element.scrollTop = element.scrollHeight
    }
  }, [rendered])

  function loadOlder() {
    const element = scroller.current
    if (element) beforeOlder.current = { height: element.scrollHeight, top: element.scrollTop }
    void history.fetchNextPage()
  }

  function handleScroll() {
    const element = scroller.current
    if (!element) return
    nearBottom.current = element.scrollHeight - element.scrollTop - element.clientHeight < NEAR_BOTTOM_PX
    if (nearBottom.current !== atBottom) setAtBottom(nearBottom.current)
  }

  function handleSend(body: string) {
    nearBottom.current = true
    outbox.send(body)
  }

  return (
    <>
      {connection === 'reconnecting' ? (
        <p className="connection-banner" role="status">Reconnecting… new messages will appear when the connection is back.</p>
      ) : null}
      <section className="channel-body" ref={scroller} onScroll={handleScroll} aria-label={`Messages in ${label}`}>
        {history.hasNextPage ? (
          <button type="button" className="load-older" onClick={loadOlder} disabled={history.isFetchingNextPage}>
            {history.isFetchingNextPage ? 'Loading…' : 'Load older messages'}
          </button>
        ) : history.isSuccess ? (
          <div className="channel-welcome">
            <span className="channel-welcome-icon" aria-hidden="true">
              {direct ? <AtSign size={32} /> : <Hash size={32} />}
            </span>
            <h2>{direct ? channelName : `Welcome to #${channelName}!`}</h2>
            <p>{direct ? `This is the beginning of your conversation with ${channelName}.`
              : `This is the start of the #${channelName} channel.`}</p>
          </div>
        ) : null}

        {history.isPending ? <p className="timeline-status" role="status">Loading messages…</p> : null}
        {history.isError ? <p className="timeline-status" role="alert">{messageForError(history.error)}</p> : null}

        <ol className="message-list" role="log" aria-live="polite" aria-relevant="additions">
          {messages.map((message, index) => (
            <CommittedMessage key={message.id} message={message} actions={actions}
              showHeader={startsGroup(message, messages[index - 1])}
              canEdit={message.authorId === me?.id}
              canDelete={message.authorId === me?.id || (myRole !== undefined && canModerate(myRole))} />
          ))}
          {outbox.pending.map((pending, index) => (
            <MessageItem key={pending.key} authorName={me?.displayName ?? 'You'} authorId={me?.id} body={pending.body}
              showHeader={index === 0 && messages.at(-1)?.authorId !== me?.id} state={pending.status}>
              {pending.status === 'failed' ? (
                <p className="message-failure" role="alert">
                  {messageForError(pending.error)}{' '}
                  <button type="button" className="link-button" onClick={() => outbox.retry(pending.key)}>Retry</button>
                  {' · '}
                  <button type="button" className="link-button" onClick={() => outbox.discard(pending.key)}>Discard</button>
                </p>
              ) : null}
            </MessageItem>
          ))}
        </ol>
      </section>
      <Composer label={`Message ${label}`} onSend={handleSend} onTyping={typing.notify} />
      <p className="typing-indicator" aria-live="polite">{typingText(typing.names)}</p>
    </>
  )
}
