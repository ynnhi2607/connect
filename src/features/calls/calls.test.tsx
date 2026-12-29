import { act, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { beforeEach, describe, expect, it } from 'vitest'
import type { DirectChannelView } from '@/features/social/api'
import { FakePeerConnection, installFakeWebRtc } from '@/test/fakeWebRtc'
import { FakeWebSocket } from '@/test/fakeWebSocket'
import { renderApp } from '@/test/render'
import { server, user } from '@/test/server'

const me = { id: user.id, username: user.username, displayName: user.displayName }
const bob = { id: 'u-bob', username: 'bob42', displayName: 'Bob' }
const dm: DirectChannelView = {
  id: 'dm-1', kind: 'DM', name: null, ownerId: null, participants: [me, bob], lastMessageAt: null,
  createdAt: '2026-12-20T09:00:00Z',
}
const call = { callId: 'call-1', channelId: 'dm-1', video: false }

let getUserMedia: ReturnType<typeof installFakeWebRtc>

beforeEach(() => {
  getUserMedia = installFakeWebRtc()
  server.use(
    http.get('*/api/v1/me', () => HttpResponse.json(user)),
    http.get('*/api/v1/dms', () => HttpResponse.json([dm])),
    http.get('*/api/v1/dms/:channelId', () => HttpResponse.json(dm)),
    http.get('*/api/v1/calls/ice-servers', () =>
      HttpResponse.json({ iceServers: [{ urls: ['stun:stun.example:3478'] }], ttlSeconds: 3600 })),
  )
})

async function openSocket() {
  const socket = await waitFor(() => FakeWebSocket.latest())
  socket.open()
  return socket
}

describe('calling', () => {
  it('rings, sends an offer once answered, applies the answer and hangs up', async () => {
    renderApp('/app/dms/dm-1')
    const socket = await openSocket()

    await userEvent.click(await screen.findByRole('button', { name: 'Start voice call' }))

    await waitFor(() => expect(socket.sentOfType('call.start')).toEqual([{ type: 'call.start', channelId: 'dm-1', video: false }]))
    expect(getUserMedia).toHaveBeenCalledWith(expect.objectContaining({ video: false }))
    act(() => socket.receive({ type: 'call.ringing', ...call, peer: { id: 'u-bob', displayName: 'Bob' } }))
    expect(await screen.findByText('Calling…')).toBeInTheDocument()

    act(() => socket.receive({ type: 'call.accepted', ...call }))
    await waitFor(() => expect(socket.sentOfType('call.signal')).toEqual([
      { type: 'call.signal', callId: 'call-1', payload: { sdp: { type: 'offer', sdp: 'fake-offer' } } },
    ]))
    const peer = FakePeerConnection.latest()
    expect(peer.config.iceServers).toEqual([{ urls: ['stun:stun.example:3478'] }])
    expect(peer.tracks).toHaveLength(1)

    act(() => socket.receive({ type: 'call.signal', ...call, payload: { sdp: { type: 'answer', sdp: 'their-answer' } } }))
    await waitFor(() => expect(peer.remoteDescription).toEqual({ type: 'answer', sdp: 'their-answer' }))
    act(() => peer.connect())
    expect(await screen.findByText('0:00')).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Hang up' }))
    expect(socket.sentOfType('call.hangup')).toEqual([{ type: 'call.hangup', callId: 'call-1' }])
    expect(peer.closed).toBe(true)
    expect(await screen.findByText('Call ended')).toBeInTheDocument()
  })

  it('answers an incoming call and replies to the offer, queueing early candidates', async () => {
    renderApp('/app')
    const socket = await openSocket()

    act(() => socket.receive({ type: 'call.incoming', ...call, from: { id: 'u-bob', displayName: 'Bob' } }))
    expect(await screen.findByText('Bob is calling…')).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Accept call' }))
    await waitFor(() => expect(socket.sentOfType('call.accept')).toEqual([{ type: 'call.accept', callId: 'call-1' }]))

    act(() => socket.receive({ type: 'call.accepted', ...call }))
    act(() => socket.receive({ type: 'call.signal', ...call, payload: { candidate: { candidate: 'early' } } }))
    act(() => socket.receive({ type: 'call.signal', ...call, payload: { sdp: { type: 'offer', sdp: 'their-offer' } } }))

    await waitFor(() => expect(socket.sentOfType('call.signal')).toContainEqual(
      { type: 'call.signal', callId: 'call-1', payload: { sdp: { type: 'answer', sdp: 'fake-answer' } } },
    ))
    const peer = FakePeerConnection.latest()
    expect(peer.remoteDescription).toEqual({ type: 'offer', sdp: 'their-offer' })
    expect(peer.candidates).toEqual([{ candidate: 'early' }])

    act(() => peer.emitCandidate({ candidate: 'mine' }))
    expect(socket.sentOfType('call.signal')).toContainEqual(
      { type: 'call.signal', callId: 'call-1', payload: { candidate: { candidate: 'mine' } } },
    )
  })

  it('declines a call and explains why a call could not start', async () => {
    renderApp('/app/dms/dm-1')
    const socket = await openSocket()

    act(() => socket.receive({ type: 'call.incoming', ...call, from: { id: 'u-bob', displayName: 'Bob' } }))
    await userEvent.click(await screen.findByRole('button', { name: 'Decline call' }))
    expect(socket.sentOfType('call.decline')).toEqual([{ type: 'call.decline', callId: 'call-1' }])

    await waitFor(() => expect(screen.getByRole('button', { name: 'Start voice call' })).toBeEnabled(), { timeout: 4000 })
    await userEvent.click(screen.getByRole('button', { name: 'Start voice call' }))
    await waitFor(() => expect(socket.sentOfType('call.start')).toHaveLength(1))
    act(() => socket.receive({ type: 'error', code: 'dm_blocked', message: 'blocked', channelId: 'dm-1' }))
    expect(await screen.findByText('You cannot call this person')).toBeInTheDocument()
  })

  it('stops ringing when the call is answered on another device', async () => {
    renderApp('/app')
    const socket = await openSocket()
    act(() => socket.receive({ type: 'call.incoming', ...call, from: { id: 'u-bob', displayName: 'Bob' } }))
    await screen.findByText('Bob is calling…')

    act(() => socket.receive({ type: 'call.ended', ...call, reason: 'answered_elsewhere' }))

    expect(await screen.findByText('Answered on another device')).toBeInTheDocument()
    expect(screen.queryByText('Bob is calling…')).toBeNull()
  })
})
