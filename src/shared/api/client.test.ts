import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import { server, problem } from '@/test/server'
import { api, logout } from './client'
import { ApiError } from './problem'

describe('api client', () => {
  it('sends the XSRF cookie value as a header on unsafe requests', async () => {
    document.cookie = 'XSRF-TOKEN=from-cookie; path=/'
    let received: string | null = null
    server.use(
      http.post('*/api/v1/auth/login', ({ request }) => {
        received = request.headers.get('X-XSRF-TOKEN')
        return HttpResponse.json({})
      }),
    )

    await api.POST('/api/v1/auth/login', { body: { email: 'a@example.com', password: 'secret-pass' } })

    expect(received).toBe('from-cookie')
  })

  it('fetches a CSRF token first when the cookie is missing', async () => {
    let received: string | null = null
    server.use(
      http.delete('*/api/v1/me/identities/:provider', ({ request }) => {
        received = request.headers.get('X-XSRF-TOKEN')
        return new HttpResponse(null, { status: 204 })
      }),
    )

    await api.DELETE('/api/v1/me/identities/{provider}', { params: { path: { provider: 'google' } } })

    expect(received).toBe('issued-token')
  })

  it('does not attach CSRF tokens to safe requests', async () => {
    document.cookie = 'XSRF-TOKEN=from-cookie; path=/'
    let received: string | null = 'unset'
    server.use(
      http.get('*/api/v1/auth/providers', ({ request }) => {
        received = request.headers.get('X-XSRF-TOKEN')
        return HttpResponse.json([])
      }),
    )

    await api.GET('/api/v1/auth/providers')

    expect(received).toBeNull()
  })

  it('turns problem details into a typed ApiError', async () => {
    server.use(
      http.post('*/api/v1/auth/register', () =>
        problem(400, 'validation_failed', { errors: [{ field: 'email', message: 'must be a well-formed email address' }] }),
      ),
    )

    const error = await api
      .POST('/api/v1/auth/register', { body: { email: 'x', displayName: 'X', password: 'password1' } })
      .catch((caught: unknown) => caught)

    expect(error).toBeInstanceOf(ApiError)
    expect(error).toMatchObject({
      status: 400,
      code: 'validation_failed',
      requestId: 'req-123',
      fieldErrors: { email: 'must be a well-formed email address' },
    })
  })

  it('logs out with a CSRF token and treats an expired session as already logged out', async () => {
    let received: string | null = null
    server.use(
      http.post('*/api/v1/auth/logout', ({ request }) => {
        received = request.headers.get('X-XSRF-TOKEN')
        return problem(401, 'unauthenticated')
      }),
    )

    await expect(logout()).resolves.toBeUndefined()
    expect(received).toBe('issued-token')
  })
})
