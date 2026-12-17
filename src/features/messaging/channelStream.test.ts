import { describe, expect, it, vi } from 'vitest'
import type { ChannelEvent } from '@/shared/realtime/RealtimeClient'
import { ChannelStream, type EventRange } from './channelStream'

const event = (seq: number, schemaVersion = 1): ChannelEvent => ({
  schemaVersion,
  eventId: `e-${seq}`,
  channelId: 'c-1',
  seq: String(seq),
  type: 'message.created',
  actorId: 'u-1',
  occurredAt: '2026-12-17T00:00:00Z',
  payload: {},
})

/** An authoritative log 1..head served like GET /events (pages of `pageSize`). */
function log(head: number, pageSize = 200) {
  return vi.fn(async (after: string, through?: string): Promise<EventRange> => {
    const upper = Math.min(through === undefined ? head : Number(through), head)
    const from = Number(after) + 1
    const to = Math.min(upper, from + pageSize - 1)
    const events = []
    for (let seq = from; seq <= to; seq++) events.push(event(seq))
    return { events, nextAfter: String(events.at(-1)?.seq ?? after), hasMore: to < upper, head: String(head) }
  })
}

function stream(cursor: number, fetchRange = log(cursor)) {
  const applied: number[] = []
  const onResync = vi.fn()
  const instance = new ChannelStream({
    cursor: String(cursor),
    fetchRange,
    apply: (events) => applied.push(...events.map((e) => Number(e.seq))),
    onResync,
    maxBuffered: 8,
  })
  return { instance, applied, onResync, fetchRange }
}

describe('ChannelStream', () => {
  it('applies contiguous events once and ignores duplicates', () => {
    const { instance, applied } = stream(0)

    instance.receive(event(1))
    instance.receive(event(2))
    instance.receive(event(2))
    instance.receive(event(1))

    expect(applied).toEqual([1, 2])
    expect(instance.position).toBe('2')
  })

  it('buffers out-of-order events and repairs the gap from the log', async () => {
    const { instance, applied, fetchRange } = stream(0, log(5))

    instance.receive(event(4))
    instance.receive(event(5))
    await vi.waitFor(() => expect(applied).toEqual([1, 2, 3, 4, 5]))

    expect(fetchRange).toHaveBeenCalledWith('0', undefined)
  })

  it('catches up from the snapshot head to the subscribed head (T11/T17)', async () => {
    const { instance, applied, fetchRange } = stream(3, log(7))

    instance.subscribed('7')
    await vi.waitFor(() => expect(applied).toEqual([4, 5, 6, 7]))

    expect(fetchRange).toHaveBeenCalledWith('3', '7')
    instance.receive(event(6))
    expect(applied).toEqual([4, 5, 6, 7])
  })

  it('repairs a lost final event when polling finds a newer head (T12)', async () => {
    const { instance, applied } = stream(2, log(3))

    await instance.catchUp('3')

    expect(applied).toEqual([3])
  })

  it('follows pagination of the log', async () => {
    const { instance, applied, fetchRange } = stream(0, log(5, 2))

    await instance.catchUp()

    expect(applied).toEqual([1, 2, 3, 4, 5])
    expect(fetchRange).toHaveBeenCalledTimes(3)
  })

  it('asks for a resync instead of buffering without bound', () => {
    const { instance, onResync } = stream(0, vi.fn(() => new Promise<EventRange>(() => undefined)))

    for (let seq = 10; seq < 30; seq++) instance.receive(event(seq))

    expect(onResync).toHaveBeenCalledTimes(1)
  })

  it('never silently skips an unknown schema version', () => {
    const { instance, applied, onResync } = stream(0)

    instance.receive(event(1, 2))

    expect(applied).toEqual([])
    expect(onResync).toHaveBeenCalled()
  })
})
