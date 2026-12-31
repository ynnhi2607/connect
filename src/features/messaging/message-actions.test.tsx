import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { beforeEach, describe, expect, it } from 'vitest'
import type { ServerDetail, ServerRole } from '@/features/community/api'
import { renderApp } from '@/test/render'
import { problem, server, user } from '@/test/server'
import { flatten, type HistoryData, mergeIntoLatest, type MessageView } from './api'

const channel = { id: 'c-1', serverId: 's-1', name: 'general', kind: 'TEXT' as const, position: 0 }

function message(overrides: Partial<MessageView> = {}): MessageView {
  return {
    id: 'm-1', channelId: 'c-1', seq: '1', authorId: user.id, authorName: 'Ana', body: 'helo', version: 1,
    createdAt: '2026-12-17T09:00:00Z', editedAt: null, deleted: false, reactions: [], kind: 'TEXT', ...overrides,
  }
}

function serve(messages: MessageView[], myRole: ServerRole = 'OWNER') {
  const detail: ServerDetail = {
    id: 's-1', name: 'Night Owls', ownerId: user.id, myRole, memberCount: 2, channels: [channel], createdAt: user.createdAt,
  }
  server.use(
    http.get('*/api/v1/me', () => HttpResponse.json(user)),
    http.get('*/api/v1/servers', () => HttpResponse.json([{ id: 's-1', name: 'Night Owls', myRole, joinedAt: user.createdAt }])),
    http.get('*/api/v1/servers/:serverId', () => HttpResponse.json(detail)),
    http.get('*/api/v1/servers/:serverId/members', () => HttpResponse.json([])),
    http.get('*/api/v1/channels/:channelId/messages', () =>
      HttpResponse.json({ messages, hasMore: false, nextBefore: '1', head: String(messages.length) })),
  )
}

const log = () => screen.findByRole('log')

beforeEach(() => serve([message()]))

describe('editing', () => {
  it('saves an edit with the version in If-Match and marks the message as edited', async () => {
    let request: { ifMatch: string | null; body: unknown } | null = null
    server.use(http.patch('*/api/v1/channels/:channelId/messages/:messageId', async ({ request: req }) => {
      request = { ifMatch: req.headers.get('If-Match'), body: await req.json() }
      return HttpResponse.json(message({ body: 'hello', version: 2, editedAt: '2026-12-17T09:05:00Z' }))
    }))
    renderApp('/app/servers/s-1/channels/c-1')

    await userEvent.click(await within(await log()).findByRole('button', { name: 'Edit message' }))
    const editor = screen.getByRole('textbox', { name: 'Edit message' })
    await userEvent.clear(editor)
    await userEvent.type(editor, 'hello{Enter}')

    expect(await within(await log()).findByText('hello')).toBeInTheDocument()
    expect(within(await log()).getByText('(edited)')).toBeInTheDocument()
    expect(request).toEqual({ ifMatch: '"1"', body: { body: 'hello' } })
  })

  it('explains a version conflict and reloads the latest version', async () => {
    let historyCalls = 0
    server.use(
      http.get('*/api/v1/channels/:channelId/messages', () => {
        historyCalls += 1
        return HttpResponse.json({ messages: [message()], hasMore: false, nextBefore: '1', head: '1' })
      }),
      http.patch('*/api/v1/channels/:channelId/messages/:messageId', () => problem(409, 'version_conflict')),
    )
    renderApp('/app/servers/s-1/channels/c-1')

    await userEvent.click(await within(await log()).findByRole('button', { name: 'Edit message' }))
    await userEvent.type(screen.getByRole('textbox', { name: 'Edit message' }), ' world{Enter}')

    expect(await screen.findByText(/Someone changed this message meanwhile/)).toBeInTheDocument()
    await waitFor(() => expect(historyCalls).toBeGreaterThan(1))
  })

  it('cancels editing with Escape', async () => {
    renderApp('/app/servers/s-1/channels/c-1')

    await userEvent.click(await within(await log()).findByRole('button', { name: 'Edit message' }))
    await userEvent.type(screen.getByRole('textbox', { name: 'Edit message' }), 'xyz{Escape}')

    expect(screen.queryByRole('textbox', { name: 'Edit message' })).not.toBeInTheDocument()
    expect(within(await log()).getByText('helo')).toBeInTheDocument()
  })
})

describe('permissions', () => {
  it('lets plain members edit and delete only their own messages', async () => {
    serve([message({ id: 'm-other', authorId: 'u-bob', authorName: 'Bob', body: 'from bob' })], 'MEMBER')
    renderApp('/app/servers/s-1/channels/c-1')

    await within(await log()).findByText('from bob')
    expect(screen.queryByRole('button', { name: 'Edit message' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Delete message' })).not.toBeInTheDocument()
  })

  it('lets moderators delete messages of others but not edit them', async () => {
    serve([message({ id: 'm-other', authorId: 'u-bob', authorName: 'Bob', body: 'from bob' })], 'MODERATOR')
    renderApp('/app/servers/s-1/channels/c-1')

    await within(await log()).findByText('from bob')
    expect(screen.queryByRole('button', { name: 'Edit message' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Delete message' })).toBeInTheDocument()
  })
})

describe('deleting', () => {
  it('confirms, deletes and shows a tombstone', async () => {
    server.use(http.delete('*/api/v1/channels/:channelId/messages/:messageId', ({ request }) => {
      expect(request.headers.get('Idempotency-Key')).toBeTruthy()
      return HttpResponse.json(message({ body: '', deleted: true, version: 2 }))
    }))
    renderApp('/app/servers/s-1/channels/c-1')

    await userEvent.click(await within(await log()).findByRole('button', { name: 'Delete message' }))
    const dialog = await screen.findByRole('dialog', { name: 'Delete message?' })
    await userEvent.click(within(dialog).getByRole('button', { name: 'Delete' }))

    expect(await within(await log()).findByText('Message deleted')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Edit message' })).not.toBeInTheDocument()
  })
})

describe('reactions', () => {
  it('toggles a reaction chip by setting the desired state', async () => {
    const calls: string[] = []
    serve([message({ reactions: [{ emoji: '👍', count: 2, me: true }] })])
    server.use(
      http.delete('*/api/v1/channels/:channelId/messages/:messageId/reactions/:emoji', ({ params }) => {
        calls.push(`DELETE ${params.emoji}`)
        return HttpResponse.json(message({ reactions: [{ emoji: '👍', count: 1, me: false }] }))
      }),
      http.put('*/api/v1/channels/:channelId/messages/:messageId/reactions/:emoji', ({ params }) => {
        calls.push(`PUT ${params.emoji}`)
        return HttpResponse.json(message({ reactions: [{ emoji: '👍', count: 2, me: true }] }))
      }),
    )
    renderApp('/app/servers/s-1/channels/c-1')

    const chip = await within(await log()).findByRole('button', { name: /👍 2, remove your reaction/ })
    expect(chip).toHaveAttribute('aria-pressed', 'true')
    await userEvent.click(chip)
    const released = await within(await log()).findByRole('button', { name: /👍 1, add your reaction/ })
    await userEvent.click(released)

    await waitFor(() => expect(calls).toEqual(['DELETE 👍', 'PUT 👍']))
  })

  it('adds a reaction from the picker', async () => {
    let added: string | undefined
    server.use(http.put('*/api/v1/channels/:channelId/messages/:messageId/reactions/:emoji', ({ params }) => {
      added = params.emoji as string
      return HttpResponse.json(message({ reactions: [{ emoji: '🎉', count: 1, me: true }] }))
    }))
    renderApp('/app/servers/s-1/channels/c-1')

    await userEvent.click(await within(await log()).findByRole('button', { name: 'Add reaction' }))
    await userEvent.click(await screen.findByRole('menuitem', { name: 'React with 🎉' }))

    expect(await within(await log()).findByRole('button', { name: /🎉 1/ })).toBeInTheDocument()
    expect(added).toBe('🎉')
  })
})

describe('cache merging', () => {
  it('replaces changed messages in place and keeps unchanged data identical', () => {
    const data: HistoryData = {
      pages: [{ messages: [message(), message({ id: 'm-2', seq: '2', body: 'two' })], hasMore: false, nextBefore: '1', head: '2' }],
      pageParams: [undefined],
    }

    const edited = mergeIntoLatest(data, [message({ body: 'hello', version: 2 })])

    expect(flatten(edited).map((m) => m.body)).toEqual(['hello', 'two'])
    expect(mergeIntoLatest(edited, [message({ body: 'hello', version: 2 })])).toBe(edited)
  })
})
