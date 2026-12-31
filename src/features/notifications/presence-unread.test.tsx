import { act, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { beforeEach, describe, expect, it } from 'vitest'
import type { ServerDetail } from '@/features/community/api'
import type { MessageView } from '@/features/messaging/api'
import { FakeWebSocket } from '@/test/fakeWebSocket'
import { renderApp } from '@/test/render'
import { server, user } from '@/test/server'
import type { NotificationView, UnreadView } from './api'

const general = { id: 'c-general', serverId: 's-1', name: 'general', kind: 'TEXT' as const, position: 0 }
const random = { id: 'c-random', serverId: 's-1', name: 'random', kind: 'TEXT' as const, position: 1 }
const detail: ServerDetail = {
  id: 's-1', name: 'Night Owls', ownerId: user.id, myRole: 'OWNER', memberCount: 2, channels: [general, random],
  createdAt: user.createdAt,
}
const bob = { userId: 'u-bob', displayName: 'Bob', role: 'MEMBER' as const, joinedAt: user.createdAt }

function message(seq: number, body: string, authorId = 'u-bob', authorName = 'Bob'): MessageView {
  return {
    id: `m-${seq}`, channelId: 'c-general', seq: String(seq), authorId, authorName, body, version: 1,
    createdAt: '2026-12-19T09:00:00Z', editedAt: null, deleted: false, reactions: [], kind: 'TEXT',
  }
}

let unread: UnreadView[]

beforeEach(() => {
  unread = []
  server.use(
    http.get('*/api/v1/me', () => HttpResponse.json(user)),
    http.get('*/api/v1/servers', () => HttpResponse.json([{ id: 's-1', name: 'Night Owls', myRole: 'OWNER', joinedAt: user.createdAt }])),
    http.get('*/api/v1/servers/:serverId', () => HttpResponse.json(detail)),
    http.get('*/api/v1/servers/:serverId/members', () =>
      HttpResponse.json([{ userId: user.id, displayName: 'Ana', role: 'OWNER', joinedAt: user.createdAt }, bob])),
    http.get('*/api/v1/me/unread', () => HttpResponse.json(unread)),
    http.get('*/api/v1/channels/:channelId/messages', () =>
      HttpResponse.json({ messages: [message(1, 'first'), message(2, 'hi @ana1234')], hasMore: false, nextBefore: '1', head: '2' })),
  )
})

describe('unread state', () => {
  it('marks other channels unread with their mention count', async () => {
    unread = [{ channelId: 'c-random', serverId: 's-1', lastReadSeq: '0', unreadCount: 4, mentionCount: 2 }]
    renderApp('/app/servers/s-1/channels/c-general')

    const sidebar = await screen.findByRole('complementary', { name: 'Night Owls channels' })
    const randomLink = within(sidebar).getByRole('link', { name: /random/ })
    await waitFor(() => expect(randomLink).toHaveClass('channel-link-unread'))
    expect(within(randomLink).getByLabelText('2 mentions')).toHaveTextContent('2')
    expect(screen.getByRole('link', { name: 'Night Owls' })).toHaveAttribute('title', 'Night Owls: 2 mentions')
  })

  it('reads the open channel up to its newest message', async () => {
    let marked: unknown = null
    server.use(http.put('*/api/v1/channels/:channelId/read-state', async ({ params, request }) => {
      marked = { channelId: params.channelId, ...(await request.json() as object) }
      return HttpResponse.json({ channelId: 'c-general', lastReadSeq: '2' })
    }))
    renderApp('/app/servers/s-1/channels/c-general')

    await waitFor(() => expect(marked).toEqual({ channelId: 'c-general', lastReadSeq: '2' }), { timeout: 3000 })
  })

  it('refetches unread counts when a watched server reports activity', async () => {
    renderApp('/app/servers/s-1/channels/c-general')
    const socket = await waitFor(() => FakeWebSocket.latest())
    socket.open()
    await waitFor(() => expect(socket.sentOfType('watch').at(-1)).toMatchObject({ servers: ['s-1'] }))

    unread = [{ channelId: 'c-random', serverId: 's-1', lastReadSeq: '0', unreadCount: 1, mentionCount: 0 }]
    socket.receive({ type: 'activity', serverId: 's-1', channelId: 'c-random' })

    const sidebar = screen.getByRole('complementary', { name: 'Night Owls channels' })
    await waitFor(() => expect(within(sidebar).getByRole('link', { name: /random/ })).toHaveClass('channel-link-unread'))
  })

  it('highlights messages that mention the reader', async () => {
    renderApp('/app/servers/s-1/channels/c-general')
    const log = await screen.findByRole('log')
    const mention = await within(log).findByText('@ana1234')
    expect(mention).toHaveClass('mention-me')
    expect(mention.closest('li')).toHaveClass('message-mentions-me')
  })
})

describe('presence and typing', () => {
  it('watches the members on screen and shows who is online', async () => {
    renderApp('/app/servers/s-1/channels/c-general')
    const socket = await waitFor(() => FakeWebSocket.latest())
    socket.open()
    await waitFor(() => expect(socket.sentOfType('watch').at(-1)).toMatchObject({ users: expect.arrayContaining(['u-bob']) }))

    socket.receive({ type: 'watching', servers: ['s-1'], presence: [{ userId: 'u-bob', status: 'online' }] })

    const members = screen.getByRole('complementary', { name: 'Members' })
    const row = within(members).getByText('Bob').closest('li')!
    await waitFor(() => expect(row.querySelector('.presence-dot')).toHaveClass('presence-online'))

    act(() => socket.receive({ type: 'presence', userId: 'u-bob', status: 'offline' }))
    expect(row.querySelector('.presence-dot')).toHaveClass('presence-offline')
  })

  it('shows who is typing and signals our own typing', async () => {
    renderApp('/app/servers/s-1/channels/c-general')
    await screen.findByRole('log')
    const socket = await waitFor(() => FakeWebSocket.latest())
    socket.open()

    socket.receive({ type: 'typing', channelId: 'c-general', userId: 'u-bob', displayName: 'Bob' })
    expect(await screen.findByText('Bob is typing…')).toBeInTheDocument()

    await userEvent.type(screen.getByRole('textbox', { name: 'Message #general' }), 'hey')
    expect(socket.sentOfType('typing')).toEqual([{ type: 'typing', channelId: 'c-general' }])
  })
})

describe('inbox', () => {
  it('lists mentions and opens the message', async () => {
    const mention: NotificationView = {
      id: 'n-1', kind: 'MENTION', channelId: 'c-random', serverId: 's-1', messageId: 'm-9', seq: '9',
      actor: { id: 'u-bob', username: 'bob42', displayName: 'Bob' }, excerpt: 'look @ana1234', read: false,
      createdAt: '2026-12-19T09:00:00Z',
    }
    server.use(http.get('*/api/v1/me/notifications', () =>
      HttpResponse.json({ notifications: [mention], hasMore: false, nextBefore: null, unreadCount: 1 })))
    const { router } = renderApp('/app')

    await userEvent.click(await screen.findByRole('button', { name: 'Inbox, 1 unread mentions' }))
    await userEvent.click(await screen.findByRole('button', { name: /Bob mentioned you/ }))

    await waitFor(() => expect(router.state.location.pathname).toBe('/app/servers/s-1/channels/c-random'))
  })
})
