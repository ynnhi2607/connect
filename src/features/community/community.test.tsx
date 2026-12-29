import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { beforeEach, describe, expect, it } from 'vitest'
import { renderApp } from '@/test/render'
import { problem, server, user } from '@/test/server'
import type { MemberView, ServerDetail } from './api'
import { tokenFromInput } from './utils'

const general = { id: 'c-general', serverId: 's-1', name: 'general', kind: 'TEXT' as const, position: 0 }
const random = { id: 'c-random', serverId: 's-1', name: 'random', kind: 'TEXT' as const, position: 1 }

function detail(overrides: Partial<ServerDetail> = {}): ServerDetail {
  return {
    id: 's-1',
    name: 'Night Owls',
    ownerId: user.id,
    myRole: 'OWNER',
    memberCount: 2,
    channels: [general, random],
    createdAt: user.createdAt,
    ...overrides,
  }
}

const members: MemberView[] = [
  { userId: user.id, displayName: 'Ana', role: 'OWNER', joinedAt: user.createdAt },
  { userId: 'u-bob', displayName: 'Bob', role: 'MEMBER', joinedAt: user.createdAt },
]

/** Lets the member list finish loading so no request outlives the test. */
async function membersLoaded(name = 'Bob') {
  const list = await screen.findByRole('complementary', { name: 'Members' })
  await within(list).findByText(name)
}

beforeEach(() => {
  server.use(http.get('*/api/v1/me', () => HttpResponse.json(user)))
})

function serveServer(serverDetail: ServerDetail) {
  server.use(
    http.get('*/api/v1/servers', () =>
      HttpResponse.json([{ id: serverDetail.id, name: serverDetail.name, myRole: serverDetail.myRole, joinedAt: user.createdAt }]),
    ),
    http.get('*/api/v1/servers/:serverId', () => HttpResponse.json(serverDetail)),
    http.get('*/api/v1/servers/:serverId/members', () => HttpResponse.json(members)),
  )
}

describe('community shell', () => {
  it('guides a user without servers to create one and opens its first channel', async () => {
    let created: ServerDetail | null = null
    server.use(
      http.get('*/api/v1/servers', () =>
        HttpResponse.json(created ? [{ id: created.id, name: created.name, myRole: 'OWNER', joinedAt: user.createdAt }] : []),
      ),
      http.post('*/api/v1/servers', async ({ request }) => {
        const body = (await request.json()) as { name: string }
        created = detail({ name: body.name, channels: [general], memberCount: 1 })
        return HttpResponse.json(created, { status: 201 })
      }),
      http.get('*/api/v1/servers/:serverId', () => HttpResponse.json(created)),
      http.get('*/api/v1/servers/:serverId/members', () => HttpResponse.json([members[0]])),
    )
    const { router } = renderApp('/app')

    await userEvent.click(await screen.findByRole('button', { name: 'Create a server' }))
    await userEvent.type(screen.getByLabelText('Server name'), 'Night Owls')
    await userEvent.click(screen.getByRole('button', { name: 'Create' }))

    await waitFor(() => expect(router.state.location.pathname).toBe('/app/servers/s-1/channels/c-general'))
    expect(await screen.findByRole('heading', { name: 'general', level: 1 })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Night Owls' })).toBeInTheDocument()
    await membersLoaded('Ana')
  })

  it('starts at home and opens the first channel of a server picked in the rail', async () => {
    serveServer(detail())
    const { router } = renderApp('/app')

    expect(await screen.findByRole('heading', { name: 'Friends', level: 1 })).toBeInTheDocument()
    await userEvent.click(await screen.findByRole('link', { name: 'Night Owls' }))

    await waitFor(() => expect(router.state.location.pathname).toBe('/app/servers/s-1/channels/c-general'))
    const channels = await screen.findByRole('complementary', { name: 'Night Owls channels' })
    expect(within(channels).getByRole('link', { name: /random/ })).toBeInTheDocument()
    const memberList = screen.getByRole('complementary', { name: 'Members' })
    expect(await within(memberList).findByText('Bob')).toBeInTheDocument()
  })

  it('hides channel management from plain members', async () => {
    serveServer(detail({ myRole: 'MEMBER' }))
    renderApp('/app/servers/s-1/channels/c-general')

    await screen.findByRole('heading', { name: 'general', level: 1 })
    await membersLoaded()
    expect(screen.queryByRole('button', { name: 'Create channel' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Remove Bob/ })).not.toBeInTheDocument()
  })

  it('creates a channel and shows the normalised name while typing', async () => {
    let posted: string | null = null
    serveServer(detail())
    server.use(
      http.post('*/api/v1/servers/:serverId/channels', async ({ request }) => {
        posted = ((await request.json()) as { name: string }).name
        return HttpResponse.json({ ...random, id: 'c-new', name: 'off-topic', position: 2 }, { status: 201 })
      }),
    )
    renderApp('/app/servers/s-1/channels/c-general')

    await userEvent.click(await screen.findByRole('button', { name: 'Create channel' }))
    await userEvent.type(screen.getByLabelText('Channel name'), 'Off Topic')
    expect(screen.getByText('Will be created as #off-topic')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Create channel' }))

    await waitFor(() => expect(posted).toBe('Off Topic'))
    await membersLoaded()
  })

  it('returns to the server list when the server is gone', async () => {
    server.use(
      http.get('*/api/v1/servers', () => HttpResponse.json([])),
      http.get('*/api/v1/servers/:serverId', () => problem(404, 'server_not_found')),
    )
    const { router } = renderApp('/app/servers/s-gone')

    await waitFor(() => expect(router.state.location.pathname).toBe('/app'))
    expect(await screen.findByRole('button', { name: 'Create a server' })).toBeInTheDocument()
  })
})

describe('invites', () => {
  it('previews an invite and joins the server', async () => {
    let joined = false
    server.use(
      http.get('*/api/v1/invites/:token', () =>
        HttpResponse.json({ serverId: 's-1', serverName: 'Night Owls', memberCount: 12, expiresAt: user.createdAt, alreadyMember: false }),
      ),
      http.post('*/api/v1/invites/:token/join', () => {
        joined = true
        return HttpResponse.json({ serverId: 's-1', alreadyMember: false })
      }),
    )
    serveServer(detail({ myRole: 'MEMBER' }))
    const { router } = renderApp('/invite/abcdefghijklmnopqrstuv')

    expect(await screen.findByRole('heading', { name: 'Night Owls' })).toBeInTheDocument()
    expect(screen.getByText('12 members')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Accept invite' }))

    await waitFor(() => expect(router.state.location.pathname).toBe('/app/servers/s-1/channels/c-general'))
    expect(joined).toBe(true)
    await membersLoaded()
  })

  it('explains an invalid invite', async () => {
    server.use(http.get('*/api/v1/invites/:token', () => problem(404, 'invite_invalid')))
    renderApp('/invite/expiredtokenexpiredtoken')

    expect(await screen.findByRole('alert')).toHaveTextContent('This invite is invalid or has expired.')
  })

  it('generates an invite link that is shown once', async () => {
    let body: unknown = null
    serveServer(detail())
    server.use(
      http.post('*/api/v1/servers/:serverId/invites', async ({ request }) => {
        body = await request.json()
        return HttpResponse.json({ id: 'i-1', token: 'tok_abcdefghijklmnop', expiresAt: user.createdAt, maxUses: 5 }, { status: 201 })
      }),
    )
    renderApp('/app/servers/s-1/channels/c-general')
    // The modal hides the rest of the page from assistive tech, so wait for the page first.
    await membersLoaded()

    await userEvent.click(await screen.findByRole('button', { name: /Night Owls/ }))
    await userEvent.click(await screen.findByRole('menuitem', { name: /Invite people/ }))
    await userEvent.click(await screen.findByRole('button', { name: 'Create invite link' }))
    await userEvent.selectOptions(screen.getByLabelText('Max number of uses'), '5')
    await userEvent.click(screen.getByRole('button', { name: 'Generate link' }))

    expect(await screen.findByLabelText('Invite link')).toHaveValue(`${window.location.origin}/invite/tok_abcdefghijklmnop`)
    expect(body).toEqual({ expiresInHours: 24, maxUses: 5 })
  })

  it('invites a friend by direct message with a fresh invite link', async () => {
    const cat = { id: 'u-cat', username: 'cat7', displayName: 'Cat' }
    let message: { body?: string } | null = null
    serveServer(detail())
    server.use(
      http.get('*/api/v1/relationships', () =>
        HttpResponse.json([{ user: cat, type: 'FRIEND', since: user.createdAt }])),
      http.post('*/api/v1/servers/:serverId/invites', () =>
        HttpResponse.json({ id: 'i-2', token: 'tok_friendinvite01', expiresAt: user.createdAt, maxUses: 0 }, { status: 201 })),
      http.post('*/api/v1/dms', () =>
        HttpResponse.json({ id: 'dm-cat', kind: 'DM', name: null, participants: [cat], createdAt: user.createdAt })),
      http.post('*/api/v1/channels/:channelId/messages', async ({ request }) => {
        message = await request.json() as { body?: string }
        return HttpResponse.json({}, { status: 201 })
      }),
    )
    renderApp('/app/servers/s-1/channels/c-general')
    await membersLoaded()

    await userEvent.click(await screen.findByRole('button', { name: /Night Owls/ }))
    await userEvent.click(await screen.findByRole('menuitem', { name: /Invite people/ }))
    await userEvent.click(await screen.findByRole('button', { name: 'Invite Cat' }))

    expect(await screen.findByRole('button', { name: 'Invite sent to Cat' })).toBeDisabled()
    expect(message!.body).toContain(`${window.location.origin}/invite/tok_friendinvite01`)
  })

  it('accepts pasted invite links or bare tokens', () => {
    expect(tokenFromInput('https://connect.example/invite/abc_DEF-123')).toBe('abc_DEF-123')
    expect(tokenFromInput('  abcdefghijklmnopqrstuv ')).toBe('abcdefghijklmnopqrstuv')
    expect(tokenFromInput('hello')).toBeNull()
  })
})
