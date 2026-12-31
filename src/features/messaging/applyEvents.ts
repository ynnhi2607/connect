import type { ChannelEvent } from '@/shared/realtime/RealtimeClient'
import { type HistoryData, mergeIntoLatest, type MessageView } from './api'

type Payload = Record<string, unknown>

const str = (payload: Payload, key: string) => String(payload[key] ?? '')
const num = (payload: Payload, key: string) => Number(payload[key] ?? 0)

/**
 * Applies in-order channel events to the history cache. Edits and deletions only apply if they are
 * newer (version) than what the cache holds, and reaction events carry the resulting count, so mixing
 * REST snapshots with events never double counts or regresses.
 */
export function applyEvents(data: HistoryData | undefined, events: ChannelEvent[], myUserId: string | undefined) {
  if (!data) return data
  let next = data
  const created: MessageView[] = []
  for (const event of events) {
    const payload = event.payload as Payload
    const messageId = str(payload, 'messageId')
    switch (event.type) {
      case 'message.created':
        created.push({
          id: messageId,
          channelId: event.channelId,
          seq: str(payload, 'createdSeq'),
          authorId: event.actorId,
          authorName: str(payload, 'authorName'),
          body: str(payload, 'body'),
          version: num(payload, 'version'),
          createdAt: str(payload, 'createdAt') || event.occurredAt,
          editedAt: null,
          deleted: false,
          reactions: [],
          kind: payload.kind === 'CALL' ? 'CALL' : 'TEXT',
          call: payload.kind === 'CALL' ? (payload.call as MessageView['call']) : undefined,
        })
        break
      case 'message.updated':
        next = update(next, messageId, (m) =>
          num(payload, 'version') > m.version
            ? { ...m, body: str(payload, 'body'), version: num(payload, 'version'), editedAt: str(payload, 'editedAt') }
            : m)
        break
      case 'message.deleted':
        next = update(next, messageId, (m) =>
          num(payload, 'version') > m.version
            ? { ...m, body: '', deleted: true, reactions: [], version: num(payload, 'version') }
            : m)
        break
      case 'reaction.added':
      case 'reaction.removed':
        next = update(next, messageId, (m) => setReaction(m, payload, event.type === 'reaction.added', myUserId))
        break
      default:
        break
    }
  }
  return created.length > 0 ? mergeIntoLatest(next, created) : next
}

function setReaction(message: MessageView, payload: Payload, added: boolean, myUserId: string | undefined): MessageView {
  if (message.deleted) return message
  const emoji = str(payload, 'emoji')
  const count = num(payload, 'count')
  const mine = str(payload, 'userId') === myUserId
  const existing = message.reactions.find((reaction) => reaction.emoji === emoji)
  const me = mine ? added : (existing?.me ?? false)
  const reactions =
    count <= 0
      ? message.reactions.filter((reaction) => reaction.emoji !== emoji)
      : existing
        ? message.reactions.map((reaction) => (reaction.emoji === emoji ? { emoji, count, me } : reaction))
        : [...message.reactions, { emoji, count, me }]
  return { ...message, reactions }
}

function update(data: HistoryData, messageId: string, change: (message: MessageView) => MessageView): HistoryData {
  let touched = false
  const pages = data.pages.map((page) => {
    const index = page.messages.findIndex((message) => message.id === messageId)
    if (index < 0) return page
    const updated = change(page.messages[index])
    if (updated === page.messages[index]) return page
    touched = true
    const messages = [...page.messages]
    messages[index] = updated
    return { ...page, messages }
  })
  return touched ? { ...data, pages } : data
}
