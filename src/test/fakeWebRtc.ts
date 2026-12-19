import { vi } from 'vitest'

/** Records what the app does with WebRTC; jsdom has no RTCPeerConnection or getUserMedia. */
export class FakePeerConnection {
  static instances: FakePeerConnection[] = []

  readonly config: RTCConfiguration
  readonly tracks: MediaStreamTrack[] = []
  readonly candidates: RTCIceCandidateInit[] = []
  localDescription: RTCSessionDescriptionInit | null = null
  remoteDescription: RTCSessionDescriptionInit | null = null
  connectionState: RTCPeerConnectionState = 'new'
  onicecandidate: ((event: { candidate: { toJSON: () => RTCIceCandidateInit } | null }) => void) | null = null
  ontrack: ((event: { streams: MediaStream[] }) => void) | null = null
  onconnectionstatechange: (() => void) | null = null
  closed = false

  constructor(config: RTCConfiguration) {
    this.config = config
    FakePeerConnection.instances.push(this)
  }

  static latest(): FakePeerConnection {
    const latest = FakePeerConnection.instances.at(-1)
    if (!latest) throw new Error('No RTCPeerConnection was created')
    return latest
  }

  addTrack(track: MediaStreamTrack) {
    this.tracks.push(track)
  }

  async createOffer() {
    return { type: 'offer' as const, sdp: 'fake-offer' }
  }

  async createAnswer() {
    return { type: 'answer' as const, sdp: 'fake-answer' }
  }

  async setLocalDescription(description: RTCSessionDescriptionInit) {
    this.localDescription = description
  }

  async setRemoteDescription(description: RTCSessionDescriptionInit) {
    this.remoteDescription = description
  }

  async addIceCandidate(candidate: RTCIceCandidateInit) {
    this.candidates.push(candidate)
  }

  /** Simulates ICE completing. */
  connect() {
    this.connectionState = 'connected'
    this.onconnectionstatechange?.()
  }

  emitCandidate(candidate: RTCIceCandidateInit) {
    this.onicecandidate?.({ candidate: { toJSON: () => candidate } })
  }

  close() {
    this.closed = true
  }
}

function fakeTrack(kind: 'audio' | 'video') {
  return { kind, enabled: true, stop: vi.fn() } as unknown as MediaStreamTrack
}

/** Installs the fakes; returns the getUserMedia mock. */
export function installFakeWebRtc() {
  FakePeerConnection.instances = []
  vi.stubGlobal('RTCPeerConnection', FakePeerConnection)
  const getUserMedia = vi.fn(async (constraints: MediaStreamConstraints) => {
    const tracks = [fakeTrack('audio'), ...(constraints.video ? [fakeTrack('video')] : [])]
    return {
      getTracks: () => tracks,
      getAudioTracks: () => tracks.filter((track) => track.kind === 'audio'),
      getVideoTracks: () => tracks.filter((track) => track.kind === 'video'),
    } as unknown as MediaStream
  })
  Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: { getUserMedia } })
  return getUserMedia
}
