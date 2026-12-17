import { afterEach, describe, expect, it, vi } from 'vitest'
import { FakeWebSocket } from '@/test/fakeWebSocket'
import { type ChannelListener, RealtimeClient } from './RealtimeClient'

function listener(): ChannelListener & Record<string, ReturnType<typeof vi.fn>> {
  return { onSubscribed: vi.fn(), onEvent: vi.fn(), onUnsubscribed: vi.fn(), onResync: vi.fn(), onError: vi.fn() }
}

afterEach(() => vi.useRealTimers())

describe('RealtimeClient', () => {
  it('subscribes once the socket opens and routes frames by channel', () => {
    const client = new RealtimeClient({ url: 'ws://test/ws/v1' })
    const general = listener()
    const random = listener()
    client.subscribe('c-1', general)
    client.subscribe('c-2', random)

    const socket = FakeWebSocket.latest()
    socket.open()
    socket.receive({ type: 'subscribed', channelId: 'c-1', head: '7' })
    socket.receive({ type: 'event', event: { channelId: 'c-2', seq: '3' } })

    expect(socket.sentOfType('subscribe').map((f) => f.channelId)).toEqual(['c-1', 'c-2'])
    expect(general.onSubscribed).toHaveBeenCalledWith('7')
    expect(random.onEvent).toHaveBeenCalledWith({ channelId: 'c-2', seq: '3' })
    expect(general.onEvent).not.toHaveBeenCalled()
    client.close()
  })

  it('reconnects with backoff and re-subscribes every channel', () => {
    vi.useFakeTimers()
    const client = new RealtimeClient({ url: 'ws://test/ws/v1' })
    client.subscribe('c-1', listener())
    FakeWebSocket.latest().open()

    FakeWebSocket.latest().serverClose(1006)
    expect(client.getStatus()).toBe('reconnecting')
    vi.advanceTimersByTime(1_000)

    const second = FakeWebSocket.latest()
    expect(FakeWebSocket.instances).toHaveLength(2)
    second.open()
    expect(second.sentOfType('subscribe').map((f) => f.channelId)).toEqual(['c-1'])
    expect(client.getStatus()).toBe('open')
    client.close()
  })

  it('tells subscribers to resync on 4009 and stops on 4001', () => {
    vi.useFakeTimers()
    const onSessionEnded = vi.fn()
    const client = new RealtimeClient({ url: 'ws://test/ws/v1', onSessionEnded })
    const channel = listener()
    client.subscribe('c-1', channel)
    FakeWebSocket.latest().open()

    FakeWebSocket.latest().serverClose(4009)
    expect(channel.onResync).toHaveBeenCalledTimes(1)
    vi.advanceTimersByTime(1_000)
    FakeWebSocket.latest().open()

    FakeWebSocket.latest().serverClose(4001)
    vi.advanceTimersByTime(60_000)
    expect(onSessionEnded).toHaveBeenCalled()
    expect(client.getStatus()).toBe('ended')
    expect(FakeWebSocket.instances).toHaveLength(2)
  })

  it('sends heartbeats and unsubscribes when the last listener leaves', () => {
    vi.useFakeTimers()
    const client = new RealtimeClient({ url: 'ws://test/ws/v1' })
    const stop = client.subscribe('c-1', listener())
    const socket = FakeWebSocket.latest()
    socket.open()

    vi.advanceTimersByTime(25_000)
    stop()

    expect(socket.sentOfType('ping')).toHaveLength(1)
    expect(socket.sentOfType('unsubscribe')).toEqual([{ type: 'unsubscribe', channelId: 'c-1' }])
    client.close()
  })
})
