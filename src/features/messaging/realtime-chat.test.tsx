import { screen, waitFor, within } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { beforeEach, describe, expect, it } from 'vitest'
import type { ServerDetail } from '@/features/community/api'
import { FakeWebSocket } from '@/test/fakeWebSocket'
import { renderApp } from '@/test/render'
import { problem, server, user } from '@/test/server'
import type { MessageView } from './api'

const channel = { id: 'c-1', serverId: 's-1', name: 'general', kind: 'TEXT' as const, position: 0 }
const detail: ServerDetail = {
  id: 's-1', name: 'Night Owls', ownerId: 'u-owner', myRole: 'MEMBER', memberCount: 2, channels: [channel],
  createdAt: user.createdAt,
}

function message(seq: number, body: string): MessageView {
  return {
    id: `m-${seq}`, channelId: 'c-1', seq: String(seq), authorId: 'u-bob', authorName: 'Bob', body, version: 1,
    createdAt: '2026-12-17T09:00:00Z', editedAt: null, deleted: false, reactions: [], kind: 'TEXT',
  }
}

function created(seq: number, body: string) {
  return {
    schemaVersion: 1, eventId: `e-${seq}`, channelId: 'c-1', seq: String(seq), type: 'message.created',
    actorId: 'u-bob', occurredAt: '2026-12-17T09:01:00Z',
    payload: { messageId: `m-${seq}`, authorName: 'Bob', body, createdSeq: String(seq), version: 1, createdAt: '2026-12-17T09:01:00Z' },
  }
}

let historyLoads = 0

beforeEach(() => {
  historyLoads = 0
  server.use(
    http.get('*/api/v1/me', () => HttpResponse.json(user)),
    http.get('*/api/v1/servers', () => HttpResponse.json([{ id: 's-1', name: 'Night Owls', myRole: 'MEMBER', joinedAt: user.createdAt }])),
    http.get('*/api/v1/servers/:serverId', () => HttpResponse.json(detail)),
    http.get('*/api/v1/servers/:serverId/members', () => HttpResponse.json([])),
    http.get('*/api/v1/channels/:channelId/messages', () => {
      historyLoads += 1
      return HttpResponse.json({ messages: [message(1, 'snapshot')], hasMore: false, nextBefore: '1', head: '1' })
    }),
  )
})

async function connected() {
  const log = await screen.findByRole('log')
  await within(log).findByText('snapshot')
  const socket = await waitFor(() => FakeWebSocket.latest())
  socket.open()
  await waitFor(() => expect(socket.sentOfType('subscribe')).toEqual([{ type: 'subscribe', channelId: 'c-1' }]))
  return { log, socket }
}

describe('realtime channel', () => {
  it('shows live messages as they are committed', async () => {
    renderApp('/app/servers/s-1/channels/c-1')
    const { log, socket } = await connected()
    socket.receive({ type: 'subscribed', channelId: 'c-1', head: '1' })

    socket.receive({ type: 'event', event: created(2, 'live from bob') })

    expect(await within(log).findByText('live from bob')).toBeInTheDocument()
  })

  it('catches up on what happened between the snapshot and the subscription', async () => {
    let requested: string | null = null
    server.use(http.get('*/api/v1/channels/:channelId/events', ({ request }) => {
      requested = new URL(request.url).search
      return HttpResponse.json({ events: [created(2, 'missed one'), created(3, 'missed two')], nextAfter: '3', hasMore: false, head: '3' })
    }))
    renderApp('/app/servers/s-1/channels/c-1')
    const { log, socket } = await connected()

    socket.receive({ type: 'subscribed', channelId: 'c-1', head: '3' })

    expect(await within(log).findByText('missed two')).toBeInTheDocument()
    expect(within(log).getByText('missed one')).toBeInTheDocument()
    expect(requested).toBe('?after=1&through=3')
  })

  it('reloads the snapshot when the server asks for a resync', async () => {
    renderApp('/app/servers/s-1/channels/c-1')
    const { socket } = await connected()
    expect(historyLoads).toBe(1)

    socket.serverClose(4009)

    await waitFor(() => expect(historyLoads).toBe(2))
  })

  it('leaves the server when access is revoked', async () => {
    let revoked = false
    server.use(http.get('*/api/v1/servers/:serverId', () => (revoked ? problem(404, 'server_not_found') : HttpResponse.json(detail))))
    const { router } = renderApp('/app/servers/s-1/channels/c-1')
    const { socket } = await connected()

    revoked = true
    socket.receive({ type: 'unsubscribed', channelId: 'c-1', reason: 'access_revoked' })

    await waitFor(() => expect(router.state.location.pathname).toBe('/app'))
  })
})
