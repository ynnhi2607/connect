import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { beforeEach, describe, expect, it } from 'vitest'
import { FakeWebSocket } from '@/test/fakeWebSocket'
import { renderApp } from '@/test/render'
import { problem, server, user } from '@/test/server'
import type { DirectChannelView, RelationshipView } from './api'

const bob = { id: 'u-bob', username: 'bob42', displayName: 'Bob' }
const cat = { id: 'u-cat', username: 'cat7', displayName: 'Cat' }
const me = { id: user.id, username: user.username, displayName: user.displayName }

function relationship(person: typeof bob, type: RelationshipView['type']): RelationshipView {
  return { user: person, type, since: '2026-12-19T09:00:00Z' }
}

const dmWithBob: DirectChannelView = {
  id: 'dm-1', kind: 'DM', name: null, ownerId: null, participants: [me, bob], lastMessageAt: null,
  createdAt: '2026-12-19T09:00:00Z',
}

let relationships: RelationshipView[]

beforeEach(() => {
  relationships = []
  server.use(
    http.get('*/api/v1/me', () => HttpResponse.json(user)),
    http.get('*/api/v1/servers', () => HttpResponse.json([{ id: 's-1', name: 'Night Owls', myRole: 'MEMBER', joinedAt: user.createdAt }])),
    http.get('*/api/v1/relationships', () => HttpResponse.json(relationships)),
  )
})

describe('friends', () => {
  it('accepts an incoming friend request', async () => {
    relationships = [relationship(bob, 'INCOMING')]
    let accepted: unknown = null
    server.use(http.put('*/api/v1/relationships/:userId', async ({ request, params }) => {
      accepted = { userId: params.userId, body: await request.json() }
      relationships = [relationship(bob, 'FRIEND')]
      return HttpResponse.json(relationships[0])
    }))
    renderApp('/app')

    await userEvent.click(await screen.findByRole('button', { name: /Pending/ }))
    await userEvent.click(await screen.findByRole('button', { name: 'Accept Bob' }))

    expect(accepted).toEqual({ userId: 'u-bob', body: { type: 'FRIEND' } })
    await userEvent.click(screen.getByRole('button', { name: 'All' }))
    expect(await screen.findByText(/@bob42 · Friend/)).toBeInTheDocument()
  })

  it('sends a friend request by username and explains failures', async () => {
    server.use(http.post('*/api/v1/relationships', async ({ request }) => {
      const { username } = (await request.json()) as { username: string }
      if (username === 'nobody') return problem(404, 'user_not_found')
      return HttpResponse.json(relationship(bob, 'OUTGOING'))
    }))
    renderApp('/app')

    await userEvent.click(await screen.findByRole('button', { name: 'Add friend' }))
    await userEvent.type(screen.getByLabelText('Username'), 'nobody')
    await userEvent.click(screen.getByRole('button', { name: 'Send friend request' }))
    expect(await screen.findByText('Nobody has that username. Check the spelling.')).toBeInTheDocument()

    await userEvent.clear(screen.getByLabelText('Username'))
    await userEvent.type(screen.getByLabelText('Username'), 'bob42')
    await userEvent.click(screen.getByRole('button', { name: 'Send friend request' }))
    expect(await screen.findByText('Friend request sent to Bob.')).toBeInTheDocument()
  })

  it('refetches the list when the server hints that it changed', async () => {
    renderApp('/app')
    expect(await screen.findByText(/No friends yet/)).toBeInTheDocument()
    const socket = await waitFor(() => FakeWebSocket.latest())
    socket.open()

    relationships = [relationship(bob, 'INCOMING')]
    socket.receive({ type: 'hint', topic: 'relationships' })

    expect(await screen.findByLabelText('1 incoming')).toBeInTheDocument()
  })
})

describe('direct messages', () => {
  it('opens a conversation from the friends list', async () => {
    relationships = [relationship(bob, 'FRIEND')]
    let dms: DirectChannelView[] = []
    server.use(
      http.post('*/api/v1/dms', () => {
        dms = [dmWithBob]
        return HttpResponse.json(dmWithBob, { status: 201 })
      }),
      http.get('*/api/v1/dms', () => HttpResponse.json(dms)),
      http.get('*/api/v1/dms/:channelId', () => HttpResponse.json(dmWithBob)),
    )
    const { router } = renderApp('/app')

    await userEvent.click(await screen.findByRole('button', { name: 'Message Bob' }))

    await waitFor(() => expect(router.state.location.pathname).toBe('/app/dms/dm-1'))
    expect(await screen.findByRole('heading', { name: 'Bob', level: 1 })).toBeInTheDocument()
    expect(screen.getByRole('textbox', { name: 'Message @Bob' })).toBeInTheDocument()
    const sidebar = screen.getByRole('complementary', { name: 'Direct messages' })
    expect(await within(sidebar).findByRole('link', { name: /Bob/ })).toBeInTheDocument()
  })

  it('creates a group with friends', async () => {
    relationships = [relationship(bob, 'FRIEND'), relationship(cat, 'FRIEND')]
    let body: unknown = null
    const group: DirectChannelView = {
      ...dmWithBob, id: 'g-1', kind: 'GROUP_DM', name: 'Weekend', ownerId: me.id, participants: [me, bob, cat],
    }
    server.use(
      http.post('*/api/v1/dms/groups', async ({ request }) => {
        body = await request.json()
        return HttpResponse.json(group, { status: 201 })
      }),
      http.get('*/api/v1/dms/:channelId', () => HttpResponse.json(group)),
    )
    const { router } = renderApp('/app')

    await userEvent.click(await screen.findByRole('button', { name: 'Create group' }))
    const dialog = await screen.findByRole('dialog')
    await userEvent.type(within(dialog).getByLabelText('Group name (optional)'), 'Weekend')
    await userEvent.click(within(dialog).getByLabelText(/Bob/))
    expect(within(dialog).getByRole('button', { name: 'Create group' })).toBeDisabled()
    await userEvent.click(within(dialog).getByLabelText(/Cat/))
    await userEvent.click(within(dialog).getByRole('button', { name: 'Create group' }))

    await waitFor(() => expect(router.state.location.pathname).toBe('/app/dms/g-1'))
    expect(body).toEqual({ userIds: ['u-bob', 'u-cat'], name: 'Weekend' })
    expect(await screen.findByRole('heading', { name: 'Weekend', level: 1 })).toBeInTheDocument()
  })

  it('leaves the page when the conversation is gone', async () => {
    server.use(http.get('*/api/v1/dms/:channelId', () => problem(404, 'channel_not_found')))
    const { router } = renderApp('/app/dms/dm-gone')

    await waitFor(() => expect(router.state.location.pathname).toBe('/app'))
  })
})

describe('settings: username', () => {
  it('changes the username', async () => {
    server.use(http.put('*/api/v1/me/username', async ({ request }) => {
      const { username } = (await request.json()) as { username: string }
      return username === 'taken' ? problem(409, 'username_taken') : HttpResponse.json({ ...user, username })
    }))
    renderApp('/settings')

    const input = await screen.findByLabelText('Username')
    expect(input).toHaveValue('ana1234')
    await userEvent.clear(input)
    await userEvent.type(input, 'taken')
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    expect(await screen.findByText('That username is already taken.')).toBeInTheDocument()

    await userEvent.clear(input)
    await userEvent.type(input, 'ana.le')
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    expect(await screen.findByText('Username saved.')).toBeInTheDocument()
  })
})
