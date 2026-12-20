import { act, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { ServerDetail } from '@/features/community/api'
import { renderApp } from '@/test/render'
import { problem, server, user } from '@/test/server'

// A stand-in for livekit-client: rooms record what the app does and let tests emit events.
const livekit = vi.hoisted(() => {
  type Listener = (...args: unknown[]) => void
  class FakeParticipant {
    isSpeaking = false
    isMicrophoneEnabled = false
    isScreenShareEnabled = false
    identity: string
    name: string
    constructor(identity: string, name: string) {
      this.identity = identity
      this.name = name
    }
    getTrackPublication() {
      return undefined
    }
    async setMicrophoneEnabled(enabled: boolean) {
      this.isMicrophoneEnabled = enabled
    }
    async setScreenShareEnabled(enabled: boolean) {
      this.isScreenShareEnabled = enabled
    }
  }
  class FakeRoom {
    static instances: FakeRoom[] = []
    listeners = new Map<string, Listener[]>()
    localParticipant = new FakeParticipant('me', 'Ana')
    remoteParticipants = new Map<string, FakeParticipant>()
    connectedWith: [string, string] | null = null
    disconnected = false
    constructor() {
      FakeRoom.instances.push(this)
    }
    on(event: string, listener: Listener) {
      this.listeners.set(event, [...(this.listeners.get(event) ?? []), listener])
      return this
    }
    emit(event: string, ...args: unknown[]) {
      this.listeners.get(event)?.forEach((listener) => listener(...args))
    }
    async connect(url: string, token: string) {
      this.connectedWith = [url, token]
    }
    disconnect() {
      this.disconnected = true
      this.emit('disconnected', 1)
    }
    join(identity: string, name: string) {
      this.remoteParticipants.set(identity, new FakeParticipant(identity, name))
      this.emit('participantConnected')
    }
  }
  return {
    FakeRoom,
    module: {
      Room: FakeRoom,
      RoomEvent: {
        ParticipantConnected: 'participantConnected', ParticipantDisconnected: 'participantDisconnected',
        ActiveSpeakersChanged: 'activeSpeakersChanged', TrackMuted: 'trackMuted', TrackUnmuted: 'trackUnmuted',
        LocalTrackPublished: 'localTrackPublished', LocalTrackUnpublished: 'localTrackUnpublished',
        TrackPublished: 'trackPublished', TrackUnpublished: 'trackUnpublished', TrackSubscribed: 'trackSubscribed',
        TrackUnsubscribed: 'trackUnsubscribed', Disconnected: 'disconnected',
      },
      Track: { Source: { ScreenShare: 'screen_share' }, Kind: { Audio: 'audio' } },
      DisconnectReason: { CLIENT_INITIATED: 1, PARTICIPANT_REMOVED: 4, ROOM_DELETED: 5 },
    },
  }
})

vi.mock('livekit-client', () => livekit.module)

const general = { id: 'c-general', serverId: 's-1', name: 'general', kind: 'TEXT' as const, position: 0 }
const lounge = { id: 'c-lounge', serverId: 's-1', name: 'lounge', kind: 'VOICE' as const, position: 1 }
const detail: ServerDetail = {
  id: 's-1', name: 'Night Owls', ownerId: user.id, myRole: 'OWNER', memberCount: 2, channels: [general, lounge],
  createdAt: user.createdAt,
}

beforeEach(() => {
  livekit.FakeRoom.instances = []
  server.use(
    http.get('*/api/v1/me', () => HttpResponse.json(user)),
    http.get('*/api/v1/servers', () => HttpResponse.json([{ id: 's-1', name: 'Night Owls', myRole: 'OWNER', joinedAt: user.createdAt }])),
    http.get('*/api/v1/servers/:serverId', () => HttpResponse.json(detail)),
    http.get('*/api/v1/servers/:serverId/members', () => HttpResponse.json([])),
    http.get('*/api/v1/servers/:serverId/voice-states', () =>
      HttpResponse.json([{ channelId: 'c-lounge', participants: [{ userId: 'u-bob', displayName: 'Bob' }] }])),
    http.post('*/api/v1/channels/:channelId/voice/token', () => HttpResponse.json({
      url: 'wss://voice.test', token: 'join-token', room: 'voice:s-1:c-lounge', expiresAt: '2026-12-20T10:05:00Z',
    })),
  )
})

describe('voice channels', () => {
  it('lists voice channels with who is in them', async () => {
    renderApp('/app/servers/s-1/channels/c-general')
    const sidebar = await screen.findByRole('complementary', { name: 'Night Owls channels' })
    expect(within(sidebar).getByText('Voice channels')).toBeInTheDocument()
    const occupants = await within(sidebar).findByRole('list', { name: 'In lounge' })
    expect(within(occupants).getByText('Bob')).toBeInTheDocument()
  })

  it('joins with a server-issued token, shows participants and leaves', async () => {
    const { router } = renderApp('/app/servers/s-1/channels/c-general')
    const sidebar = await screen.findByRole('complementary', { name: 'Night Owls channels' })

    await userEvent.click(within(sidebar).getByRole('link', { name: /lounge/ }))

    await waitFor(() => expect(router.state.location.pathname).toBe('/app/servers/s-1/channels/c-lounge'))
    await waitFor(() => expect(livekit.FakeRoom.instances[0]?.connectedWith).toEqual(['wss://voice.test', 'join-token']))
    const room = livekit.FakeRoom.instances[0]
    expect(await screen.findByText('Voice connected')).toBeInTheDocument()
    expect(room.localParticipant.isMicrophoneEnabled).toBe(true)

    act(() => room.join('u-bob', 'Bob'))
    const stage = screen.getByRole('region', { name: 'Voice channel lounge' })
    expect(await within(stage).findByText('Bob')).toBeInTheDocument()
    expect(within(stage).getByText('Ana (you)')).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Mute microphone' }))
    expect(room.localParticipant.isMicrophoneEnabled).toBe(false)

    await userEvent.click(screen.getByRole('button', { name: 'Leave voice channel' }))
    expect(room.disconnected).toBe(true)
    await waitFor(() => expect(screen.queryByText('Voice connected')).toBeNull())
  })

  it('tells the user when the server removed them from voice', async () => {
    renderApp('/app/servers/s-1/channels/c-lounge')
    await userEvent.click(await screen.findByRole('button', { name: 'Join voice' }))
    await screen.findByText('Voice connected')

    act(() => livekit.FakeRoom.instances[0].emit('disconnected', 4))

    expect(await screen.findByText('You were disconnected from the voice channel.')).toBeInTheDocument()
    expect(screen.queryByText('Voice connected')).toBeNull()
  })

  it('explains when voice is not available', async () => {
    server.use(http.post('*/api/v1/channels/:channelId/voice/token', () => problem(503, 'voice_unavailable')))
    renderApp('/app/servers/s-1/channels/c-lounge')

    await userEvent.click(await screen.findByRole('button', { name: 'Join voice' }))

    expect(await screen.findByText(/Voice channels are not available right now/)).toBeInTheDocument()
    expect(livekit.FakeRoom.instances).toHaveLength(0)
  })

  it('creates a voice channel', async () => {
    let body: unknown = null
    server.use(http.post('*/api/v1/servers/:serverId/channels', async ({ request }) => {
      body = await request.json()
      return HttpResponse.json({ ...lounge, id: 'c-new', name: 'hangout' }, { status: 201 })
    }))
    renderApp('/app/servers/s-1/channels/c-general')

    await userEvent.click(await screen.findByRole('button', { name: 'Create channel' }))
    const dialog = await screen.findByRole('dialog')
    await userEvent.click(within(dialog).getByLabelText(/Voice/))
    await userEvent.type(within(dialog).getByLabelText('Channel name'), 'Hangout')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Create channel' }))

    await waitFor(() => expect(body).toEqual({ name: 'Hangout', kind: 'VOICE' }))
  })
})
