import { describe, expect, it } from 'vitest'
import type { ChannelEvent } from '@/shared/realtime/RealtimeClient'
import type { HistoryData, MessageView } from './api'
import { applyEvents } from './applyEvents'
import { flatten } from './api'

const ME = 'u-me'

function message(overrides: Partial<MessageView> = {}): MessageView {
  return {
    id: 'm-1', channelId: 'c-1', seq: '1', authorId: 'u-bob', authorName: 'Bob', body: 'hi', version: 1,
    createdAt: '2026-12-17T09:00:00Z', editedAt: null, deleted: false, reactions: [], kind: 'TEXT', ...overrides,
  }
}

function data(...messages: MessageView[]): HistoryData {
  return { pages: [{ messages, hasMore: false, nextBefore: '1', head: '1' }], pageParams: [undefined] }
}

function event(seq: number, type: string, payload: Record<string, unknown>, actorId = 'u-bob'): ChannelEvent {
  return {
    schemaVersion: 1, eventId: `e-${seq}`, channelId: 'c-1', seq: String(seq), type, actorId,
    occurredAt: '2026-12-17T09:01:00Z', payload,
  }
}

describe('applyEvents', () => {
  it('adds created messages once, even if the REST response already inserted them', () => {
    const created = event(2, 'message.created', {
      messageId: 'm-2', authorName: 'Bob', body: 'new', createdSeq: '2', version: 1, createdAt: '2026-12-17T09:01:00Z',
    })

    const once = applyEvents(data(message()), [created], ME)
    const twice = applyEvents(once, [created], ME)

    expect(flatten(twice).map((m) => m.body)).toEqual(['hi', 'new'])
    expect(flatten(twice)[1]).toMatchObject({ authorId: 'u-bob', authorName: 'Bob', seq: '2', reactions: [] })
  })

  it('keeps the call summary of CALL messages', () => {
    const call = event(2, 'message.created', {
      messageId: 'm-2', authorName: 'Bob', body: 'Voice call · 5:02', createdSeq: '2', version: 1,
      kind: 'CALL', call: { outcome: 'COMPLETED', video: false, durationSeconds: 302 },
    })

    const [, summary] = flatten(applyEvents(data(message()), [call], ME))
    expect(summary).toMatchObject({ kind: 'CALL', call: { outcome: 'COMPLETED', durationSeconds: 302 } })
  })

  it('applies edits and deletions only when they are newer', () => {
    const edited = applyEvents(data(message({ version: 3, body: 'v3' })), [
      event(5, 'message.updated', { messageId: 'm-1', body: 'stale v2', version: 2, editedAt: 'x' }),
    ], ME)
    expect(flatten(edited)[0].body).toBe('v3')

    const deleted = applyEvents(edited, [event(6, 'message.deleted', { messageId: 'm-1', version: 4 })], ME)
    expect(flatten(deleted)[0]).toMatchObject({ deleted: true, body: '', version: 4 })
  })

  it('sets reaction counts from the event instead of adding to them', () => {
    // The REST snapshot already counted Bob's and my reaction (count 2).
    const snapshot = data(message({ reactions: [{ emoji: '👍', count: 2, me: true }] }))

    const afterBob = applyEvents(snapshot, [event(2, 'reaction.added', { messageId: 'm-1', emoji: '👍', userId: 'u-bob', count: 1 })], ME)
    const afterMe = applyEvents(afterBob, [event(3, 'reaction.added', { messageId: 'm-1', emoji: '👍', userId: ME, count: 2 }, ME)], ME)

    expect(flatten(afterMe)[0].reactions).toEqual([{ emoji: '👍', count: 2, me: true }])

    const removed = applyEvents(afterMe, [event(4, 'reaction.removed', { messageId: 'm-1', emoji: '👍', userId: ME, count: 1 }, ME)], ME)
    expect(flatten(removed)[0].reactions).toEqual([{ emoji: '👍', count: 1, me: false }])

    const empty = applyEvents(removed, [event(5, 'reaction.removed', { messageId: 'm-1', emoji: '👍', userId: 'u-bob', count: 0 })], ME)
    expect(flatten(empty)[0].reactions).toEqual([])
  })
})
