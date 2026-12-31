import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { beforeEach, describe, expect, it } from 'vitest'
import type { ServerDetail } from '@/features/community/api'
import { renderApp } from '@/test/render'
import { problem, server, user } from '@/test/server'
import { flatten, type HistoryData, mergeIntoLatest, type MessageView } from './api'

const channel = { id: 'c-1', serverId: 's-1', name: 'general', kind: 'TEXT' as const, position: 0 }
const serverDetail: ServerDetail = {
  id: 's-1', name: 'Night Owls', ownerId: user.id, myRole: 'OWNER', memberCount: 1, channels: [channel],
  createdAt: user.createdAt,
}

function message(seq: number, body: string, authorId = user.id, authorName = 'Ana'): MessageView {
  return {
    id: `m-${seq}`, channelId: 'c-1', seq: String(seq), authorId, authorName, body, version: 1,
    createdAt: new Date(Date.UTC(2026, 11, 17, 9, 0, seq)).toISOString(), editedAt: null, deleted: false,
    reactions: [], kind: 'TEXT',
  }
}

beforeEach(() => {
  server.use(
    http.get('*/api/v1/me', () => HttpResponse.json(user)),
    http.get('*/api/v1/servers', () => HttpResponse.json([{ id: 's-1', name: 'Night Owls', myRole: 'OWNER', joinedAt: user.createdAt }])),
    http.get('*/api/v1/servers/:serverId', () => HttpResponse.json(serverDetail)),
    http.get('*/api/v1/servers/:serverId/members', () =>
      HttpResponse.json([{ userId: user.id, displayName: 'Ana', role: 'OWNER', joinedAt: user.createdAt }])),
  )
})

const timeline = () => screen.findByRole('log')
const composer = () => screen.findByRole('textbox', { name: 'Message #general' })

describe('channel chat', () => {
  it('shows history and sends a message with an idempotency key', async () => {
    let received: { key: string | null; body: unknown } | null = null
    server.use(
      http.get('*/api/v1/channels/:channelId/messages', () =>
        HttpResponse.json({ messages: [message(1, 'first!')], hasMore: false, nextBefore: '1', head: '1' })),
      http.post('*/api/v1/channels/:channelId/messages', async ({ request }) => {
        received = { key: request.headers.get('Idempotency-Key'), body: await request.json() }
        return HttpResponse.json(message(2, 'hello there'), { status: 201 })
      }),
    )
    renderApp('/app/servers/s-1/channels/c-1')

    expect(await within(await timeline()).findByText('first!')).toBeInTheDocument()
    await userEvent.type(await composer(), 'hello there{Enter}')

    expect(await within(await timeline()).findByText('hello there')).toBeInTheDocument()
    expect(received!.key).toMatch(/^[0-9a-f-]{36}$/)
    expect(received!.body).toEqual({ body: 'hello there' })
    expect(await composer()).toHaveValue('')
  })

  it('keeps a failed message with the same key and retries it', async () => {
    const keys: (string | null)[] = []
    server.use(
      http.post('*/api/v1/channels/:channelId/messages', ({ request }) => {
        keys.push(request.headers.get('Idempotency-Key'))
        return keys.length === 1 ? problem(503, 'internal_error') : HttpResponse.json(message(1, 'try again'), { status: 201 })
      }),
    )
    renderApp('/app/servers/s-1/channels/c-1')

    await userEvent.type(await composer(), 'try again{Enter}')
    const log = await timeline()
    await userEvent.click(await within(log).findByRole('button', { name: 'Retry' }))

    await waitFor(() => expect(within(log).queryByRole('button', { name: 'Retry' })).not.toBeInTheDocument())
    expect(within(log).getByText('try again')).toBeInTheDocument()
    expect(keys).toHaveLength(2)
    expect(keys[0]).toBe(keys[1])
  })

  it('loads older messages on demand', async () => {
    server.use(
      http.get('*/api/v1/channels/:channelId/messages', ({ request }) => {
        const before = new URL(request.url).searchParams.get('before')
        return before === '3'
          ? HttpResponse.json({ messages: [message(1, 'oldest'), message(2, 'older')], hasMore: false, nextBefore: '1', head: '4' })
          : HttpResponse.json({ messages: [message(3, 'recent'), message(4, 'latest')], hasMore: true, nextBefore: '3', head: '4' })
      }),
    )
    renderApp('/app/servers/s-1/channels/c-1')

    await userEvent.click(await screen.findByRole('button', { name: 'Load older messages' }))

    const log = await timeline()
    await within(log).findByText('oldest')
    const bodies = within(log).getAllByRole('listitem').map((item) => item.querySelector('.message-body')?.textContent)
    expect(bodies).toEqual(['oldest', 'older', 'recent', 'latest'])
    expect(await screen.findByRole('heading', { name: 'Welcome to #general!' })).toBeInTheDocument()
  })

  it('uses Shift+Enter for new lines and ignores Enter while an IME is composing', async () => {
    let posts = 0
    server.use(http.post('*/api/v1/channels/:channelId/messages', () => {
      posts += 1
      return HttpResponse.json(message(1, 'x'), { status: 201 })
    }))
    renderApp('/app/servers/s-1/channels/c-1')
    const input = await composer()

    await userEvent.type(input, 'line one{Shift>}{Enter}{/Shift}line two')
    expect(input).toHaveValue('line one\nline two')
    fireEvent.keyDown(input, { key: 'Enter', isComposing: true })
    expect(posts).toBe(0)
  })
})

describe('history cache helpers', () => {
  it('flattens pages oldest first and merges new messages without duplicates', () => {
    const data: HistoryData = {
      pages: [
        { messages: [message(3, 'c'), message(4, 'd')], hasMore: true, nextBefore: '3', head: '4' },
        { messages: [message(1, 'a'), message(2, 'b')], hasMore: false, nextBefore: '1', head: '4' },
      ],
      pageParams: [undefined, '3'],
    }

    const merged = mergeIntoLatest(data, [message(4, 'd'), message(6, 'f'), message(5, 'e')])

    expect(flatten(merged).map((m) => m.body)).toEqual(['a', 'b', 'c', 'd', 'e', 'f'])
    expect(mergeIntoLatest(merged, [message(6, 'f')])).toBe(merged)
  })
})
