import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import { renderApp } from '@/test/render'
import { problem, server, user } from '@/test/server'

describe('settings: sign-in methods', () => {
  it('does not allow unlinking the only sign-in method', async () => {
    server.use(
      http.get('*/api/v1/me', () =>
        HttpResponse.json({ ...user, hasPassword: false, identities: [{ provider: 'google', linkedAt: user.createdAt }] }),
      ),
    )
    renderApp('/settings')

    expect(await screen.findByRole('button', { name: /unlink google/i })).toBeDisabled()
  })

  it('unlinks Google when a password exists and refreshes the profile', async () => {
    let linked = true
    server.use(
      http.get('*/api/v1/me', () =>
        HttpResponse.json({ ...user, identities: linked ? [{ provider: 'google', linkedAt: user.createdAt }] : [] }),
      ),
      http.delete('*/api/v1/me/identities/google', () => {
        linked = false
        return new HttpResponse(null, { status: 204 })
      }),
    )
    renderApp('/settings')

    await userEvent.click(await screen.findByRole('button', { name: /unlink google/i }))

    expect(await screen.findByRole('button', { name: 'Link Google' })).toBeEnabled()
  })

  it('shows the server explanation when unlinking is refused', async () => {
    server.use(
      http.get('*/api/v1/me', () =>
        HttpResponse.json({ ...user, identities: [{ provider: 'google', linkedAt: user.createdAt }] }),
      ),
      http.delete('*/api/v1/me/identities/google', () => problem(409, 'last_sign_in_method')),
    )
    renderApp('/settings')

    await userEvent.click(await screen.findByRole('button', { name: /unlink google/i }))

    expect(await screen.findByRole('alert')).toHaveTextContent('This is your only way to sign in')
  })

  it('reports errors from the Google linking redirect', async () => {
    server.use(http.get('*/api/v1/me', () => HttpResponse.json(user)))
    renderApp('/settings?error=identity_linked_to_other_user')

    expect(await screen.findByRole('alert')).toHaveTextContent('already linked to a different Connect account')
  })
})
