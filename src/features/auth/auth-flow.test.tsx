import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import { renderApp } from '@/test/render'
import { problem, server, user } from '@/test/server'

describe('authentication flow', () => {
  it('sends anonymous visitors of protected pages to sign in', async () => {
    const { router } = renderApp('/settings')

    await waitFor(() => expect(router.state.location.pathname).toBe('/auth'))
    expect(await screen.findByRole('heading', { name: /enter your/i })).toBeInTheDocument()
  })

  it('signs in and returns to the page the user originally asked for', async () => {
    let session: typeof user | null = null
    server.use(
      http.get('*/api/v1/me', () => (session ? HttpResponse.json(session) : problem(401, 'unauthenticated'))),
      http.post('*/api/v1/auth/login', async ({ request }) => {
        const body = (await request.json()) as { email: string }
        session = { ...user, email: body.email }
        return HttpResponse.json(session)
      }),
    )
    const { router } = renderApp('/auth', { from: '/settings' })

    await userEvent.type(await screen.findByLabelText('Email'), 'ana@example.com')
    await userEvent.type(screen.getByLabelText('Password'), 'correct horse')
    await userEvent.click(screen.getByRole('button', { name: /find your connection/i }))

    await waitFor(() => expect(router.state.location.pathname).toBe('/settings'))
    expect(await screen.findByRole('heading', { name: 'Sign-in methods' })).toBeInTheDocument()
  })

  it('shows a generic message for wrong credentials', async () => {
    server.use(http.post('*/api/v1/auth/login', () => problem(401, 'invalid_credentials')))
    renderApp('/auth')

    await userEvent.type(await screen.findByLabelText('Email'), 'ana@example.com')
    await userEvent.type(screen.getByLabelText('Password'), 'wrong password')
    await userEvent.click(screen.getByRole('button', { name: /find your connection/i }))

    expect(await screen.findByRole('alert')).toHaveTextContent('That email and password do not match.')
  })

  it('shows field errors returned by registration', async () => {
    server.use(
      http.post('*/api/v1/auth/register', () =>
        problem(400, 'validation_failed', { errors: [{ field: 'displayName', message: 'must not be blank' }] }),
      ),
    )
    renderApp('/auth')

    await userEvent.click(await screen.findByRole('tab', { name: 'Sign up' }))
    await userEvent.type(screen.getByLabelText('Name'), ' ')
    await userEvent.type(screen.getByLabelText('Email'), 'ana@example.com')
    await userEvent.type(screen.getByLabelText('Password'), 'correct horse')
    await userEvent.click(screen.getByRole('button', { name: /create your space/i }))

    expect(await screen.findByText('must not be blank')).toBeInTheDocument()
  })

  it('offers Google sign-in through a full-page link to the backend', async () => {
    renderApp('/auth')

    const google = await screen.findByRole('link', { name: /continue with google/i })

    expect(google).toHaveAttribute('href', '/oauth2/authorization/google')
  })

  it('explains why a Google sign-in was refused', async () => {
    renderApp('/auth?error=account_exists_link_required')

    expect(await screen.findByRole('alert')).toHaveTextContent(/sign in with your password, then link google/i)
  })

  it('keeps signed-in users away from the sign-in page', async () => {
    server.use(http.get('*/api/v1/me', () => HttpResponse.json(user)))
    const { router } = renderApp('/auth')

    await waitFor(() => expect(router.state.location.pathname).toBe('/app'))
    expect(await screen.findByText('Ana')).toBeInTheDocument()
  })
})
