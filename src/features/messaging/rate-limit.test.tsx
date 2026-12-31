import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { beforeEach, describe, expect, it } from 'vitest'
import type { ServerDetail } from '@/features/community/api'
import { ApiError } from '@/shared/api/problem'
import { messageForError } from '@/shared/api/messages'
import { renderApp } from '@/test/render'
import { problem, server, user } from '@/test/server'
import type { MessageView } from './api'

const channel = { id: 'c-1', serverId: 's-1', name: 'general', kind: 'TEXT' as const, position: 0 }
const detail: ServerDetail = {
  id: 's-1', name: 'Night Owls', ownerId: user.id, myRole: 'OWNER', memberCount: 1, channels: [channel],
  createdAt: user.createdAt,
}

beforeEach(() => {
  server.use(
    http.get('*/api/v1/me', () => HttpResponse.json(user)),
    http.get('*/api/v1/servers', () => HttpResponse.json([{ id: 's-1', name: 'Night Owls', myRole: 'OWNER', joinedAt: user.createdAt }])),
    http.get('*/api/v1/servers/:serverId', () => HttpResponse.json(detail)),
    http.get('*/api/v1/servers/:serverId/members', () => HttpResponse.json([])),
  )
})

describe('rate limiting', () => {
  it('waits for Retry-After and resends with the same idempotency key', async () => {
    const keys: string[] = []
    server.use(http.post('*/api/v1/channels/:channelId/messages', async ({ request }) => {
      keys.push(request.headers.get('Idempotency-Key')!)
      if (keys.length === 1) {
        const limited = problem(429, 'rate_limited', { retryAfterSeconds: 1 })
        limited.headers.set('Retry-After', '1')
        return limited
      }
      const { body } = (await request.json()) as { body: string }
      const sent: MessageView = {
        id: 'm-1', channelId: 'c-1', seq: '1', authorId: user.id, authorName: 'Ana', body, version: 1,
        createdAt: '2026-12-19T09:00:00Z', editedAt: null, deleted: false, reactions: [], kind: 'TEXT',
      }
      return HttpResponse.json(sent, { status: 201 })
    }))
    renderApp('/app/servers/s-1/channels/c-1')

    await userEvent.type(await screen.findByRole('textbox', { name: 'Message #general' }), 'slow down{Enter}')

    const log = screen.getByRole('log')
    await within(log).findByText('slow down', {}, { timeout: 4000 })
    await expect.poll(() => keys.length, { timeout: 4000 }).toBe(2)
    expect(keys[1]).toBe(keys[0])
    expect(within(log).queryByRole('alert')).toBeNull()
  })

  it('tells the user how long to wait', () => {
    const error = new ApiError(429, { code: 'rate_limited', retryAfterSeconds: 7 })
    expect(messageForError(error)).toBe("You're doing that too fast. Try again in 7 s.")
  })
})
