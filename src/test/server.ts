import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import type { Schemas } from '@/shared/api/client'

export const user: Schemas['UserProfile'] = {
  id: '0193f0a0-0000-7000-8000-000000000001',
  email: 'ana@example.com',
  username: 'ana1234',
  displayName: 'Ana',
  hasPassword: true,
  identities: [],
  createdAt: '2026-12-15T00:00:00Z',
  avatarVersion: null,
}

export function problem(status: number, code: string, extra: Record<string, unknown> = {}) {
  return HttpResponse.json(
    { status, code, detail: `problem ${code}`, requestId: 'req-123', ...extra },
    { status, headers: { 'Content-Type': 'application/problem+json' } },
  )
}

/** Defaults model an anonymous visitor with Google sign-in available. */
export const handlers = [
  http.get('*/api/v1/me', () => problem(401, 'unauthenticated')),
  http.get('*/api/v1/auth/providers', () =>
    HttpResponse.json([{ id: 'google', authorizationUrl: '/oauth2/authorization/google' }]),
  ),
  http.get('*/api/v1/servers', () => HttpResponse.json([])),
  http.get('*/api/v1/relationships', () => HttpResponse.json([])),
  http.get('*/api/v1/dms', () => HttpResponse.json([])),
  http.get('*/api/v1/me/unread', () => HttpResponse.json([])),
  http.get('*/api/v1/me/notifications', () =>
    HttpResponse.json({ notifications: [], hasMore: false, nextBefore: null, unreadCount: 0 }),
  ),
  http.put('*/api/v1/channels/:channelId/read-state', async ({ params, request }) => {
    const { lastReadSeq } = (await request.json()) as { lastReadSeq: string }
    return HttpResponse.json({ channelId: String(params.channelId), lastReadSeq })
  }),
  http.get('*/api/v1/channels/:channelId/messages', () =>
    HttpResponse.json({ messages: [], hasMore: false, nextBefore: '0', head: '0' }),
  ),
  http.get('*/api/v1/auth/csrf', () => {
    document.cookie = 'XSRF-TOKEN=issued-token; path=/'
    return HttpResponse.json({ headerName: 'X-XSRF-TOKEN', token: 'issued-token' })
  }),
]

export const server = setupServer(...handlers)
