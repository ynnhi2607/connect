import { screen, waitFor } from '@testing-library/react'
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

  it('renames the user and shows the new name', async () => {
    let sent: unknown = null
    server.use(
      http.get('*/api/v1/me', () => HttpResponse.json(user)),
      http.put('*/api/v1/me/display-name', async ({ request }) => {
        sent = await request.json()
        return HttpResponse.json({ ...user, displayName: 'Ana Lê' })
      }),
    )
    renderApp('/settings')

    const input = await screen.findByLabelText('Display name')
    await userEvent.clear(input)
    await userEvent.type(input, '  Ana Lê ')
    await userEvent.click(screen.getByRole('button', { name: 'Save display name' }))

    expect(await screen.findByText('Display name saved.')).toBeInTheDocument()
    expect(sent).toEqual({ displayName: 'Ana Lê' })
    expect(screen.getByText('Ana Lê', { selector: 'strong' })).toBeInTheDocument()
  })

  it('removes the profile picture', async () => {
    let removed = false
    server.use(
      http.get('*/api/v1/me', () => HttpResponse.json({ ...user, avatarVersion: 1735000000000 })),
      http.delete('*/api/v1/me/avatar', () => {
        removed = true
        return HttpResponse.json({ ...user, avatarVersion: null })
      }),
    )
    renderApp('/settings')

    await userEvent.click(await screen.findByRole('button', { name: /Remove/ }))

    await waitFor(() => expect(screen.queryByRole('button', { name: /Remove/ })).toBeNull())
    expect(removed).toBe(true)
  })

  it('reports errors from the Google linking redirect', async () => {
    server.use(http.get('*/api/v1/me', () => HttpResponse.json(user)))
    renderApp('/settings?error=identity_linked_to_other_user')

    expect(await screen.findByRole('alert')).toHaveTextContent('already linked to a different Connect account')
  })
})
