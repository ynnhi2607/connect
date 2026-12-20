import createClient, { type Middleware } from 'openapi-fetch'
import { toApiError } from './problem'
import type { paths } from './schema'

const CSRF_COOKIE = 'XSRF-TOKEN'
const CSRF_HEADER = 'X-XSRF-TOKEN'
const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS'])

export function readCookie(name: string): string | undefined {
  const prefix = `${name}=`
  const match = document.cookie.split('; ').find((cookie) => cookie.startsWith(prefix))
  return match ? decodeURIComponent(match.slice(prefix.length)) : undefined
}

/** Asks the backend to issue the CSRF cookie (double-submit pattern) and returns its value. */
async function ensureCsrfToken(): Promise<string> {
  const existing = readCookie(CSRF_COOKIE)
  if (existing) return existing
  const response = await fetch('/api/v1/auth/csrf', { credentials: 'same-origin' })
  if (!response.ok) throw await toApiError(response)
  const issued = readCookie(CSRF_COOKIE) ?? ((await response.json()) as { token?: string }).token
  if (!issued) throw new Error('The server did not issue a CSRF token')
  return issued
}

/** Attaches the CSRF token to unsafe requests. */
export async function withCsrf(headers: Headers, method: string): Promise<void> {
  if (!SAFE_METHODS.has(method.toUpperCase())) {
    headers.set(CSRF_HEADER, await ensureCsrfToken())
  }
}

const csrfMiddleware: Middleware = {
  async onRequest({ request }) {
    await withCsrf(request.headers, request.method)
    return request
  },
}

/** Turns every non-2xx response into an ApiError, so callers only handle the happy path. */
const problemMiddleware: Middleware = {
  async onResponse({ response }) {
    if (!response.ok) throw await toApiError(response)
    return response
  },
}

/** Typed client generated from the backend's committed OpenAPI contract. */
export const api = createClient<paths>({
  baseUrl: globalThis.location?.origin ?? '',
  credentials: 'same-origin',
  // Resolve fetch per call (not at import time) so instrumentation and test interceptors apply.
  fetch: (request) => globalThis.fetch(request),
})
api.use(csrfMiddleware, problemMiddleware)

/** Logout is handled by a Spring Security filter, so it is not part of the generated contract. */
export async function logout(): Promise<void> {
  const headers = new Headers()
  await withCsrf(headers, 'POST')
  const response = await fetch('/api/v1/auth/logout', { method: 'POST', headers, credentials: 'same-origin' })
  if (!response.ok && response.status !== 401) throw await toApiError(response)
}

export type Schemas = import('./schema').components['schemas']
