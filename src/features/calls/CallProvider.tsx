import { type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import type { CallFrame, SignalPayload } from '@/shared/realtime/RealtimeClient'
import { useRealtime } from '@/shared/realtime/context'
import { iceServersQuery } from './api'
import { type CallActions, CallContext, type CallState, idleCall } from './context'
import { CallOverlay } from './components/CallOverlay'
import './calls.css'

/** How long the "Call ended" notice stays before the call UI disappears. */
const ENDED_NOTICE_MS = 2_500

/**
 * 1:1 video goes peer to peer or through our small TURN relay, so keep it modest: 640x360 at up to
 * 24 fps encodes and decodes smoothly on most laptops and phones and fits a weak uplink.
 */
const VIDEO_CONSTRAINTS: MediaTrackConstraints = {
  width: { ideal: 640 },
  height: { ideal: 360 },
  frameRate: { ideal: 24, max: 30 },
}
/** Upper bound for the outgoing video; the browser adapts below it when the network is poor. */
const VIDEO_MAX_BITRATE = 800_000

/** Caps video bitrate and prefers a steady frame rate over resolution when bandwidth drops. */
async function tuneVideoSender(sender: RTCRtpSender | undefined) {
  if (!sender || sender.track?.kind !== 'video' || typeof sender.getParameters !== 'function') return
  try {
    const parameters = sender.getParameters()
    parameters.encodings = (parameters.encodings?.length ? parameters.encodings : [{}])
      .map((encoding) => ({ ...encoding, maxBitrate: VIDEO_MAX_BITRATE, maxFramerate: 24 }))
    parameters.degradationPreference = 'maintain-framerate'
    await sender.setParameters(parameters)
  } catch {
    // Some browsers reject parameters before negotiation; the defaults still work.
  }
}

/**
 * One call at a time, for the whole app. Signalling goes over the shared realtime socket; media flows
 * peer to peer through an RTCPeerConnection (STUN/TURN from the server).
 *
 * Negotiation is fixed and simple because roles are known: the caller sends the offer once the callee
 * accepted, the callee answers. ICE candidates trickle both ways; candidates that arrive before the
 * remote description are queued.
 */
export function CallProvider({ children }: { children: ReactNode }) {
  const realtime = useRealtime()
  const queryClient = useQueryClient()
  const [state, setState] = useState<CallState>(idleCall)
  const current = useRef<CallState>(idleCall)
  const peer = useRef<RTCPeerConnection | null>(null)
  const local = useRef<MediaStream | null>(null)
  const pendingCandidates = useRef<RTCIceCandidateInit[]>([])
  const earlySignals = useRef<SignalPayload[]>([])
  const applyRemoteRef = useRef<(payload: SignalPayload) => Promise<void>>(async () => undefined)
  const endedTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)

  const update = useCallback((next: CallState | ((previous: CallState) => CallState)) => {
    const value = typeof next === 'function' ? next(current.current) : next
    current.current = value
    setState(value)
  }, [])

  const release = useCallback(() => {
    peer.current?.close()
    peer.current = null
    local.current?.getTracks().forEach((track) => track.stop())
    local.current = null
    pendingCandidates.current = []
    earlySignals.current = []
  }, [])

  const finish = useCallback((reason: string) => {
    release()
    update((previous) => ({ ...idleCall, phase: 'ended', peerName: previous.peerName, endReason: reason }))
    clearTimeout(endedTimer.current)
    endedTimer.current = setTimeout(() => {
      if (current.current.phase === 'ended') update(idleCall)
    }, ENDED_NOTICE_MS)
  }, [release, update])

  const signal = useCallback((payload: SignalPayload) => {
    const { callId } = current.current
    if (callId) realtime.sendCall({ type: 'call.signal', callId, payload })
  }, [realtime])

  const openMedia = useCallback(async (video: boolean) => {
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      video: video ? VIDEO_CONSTRAINTS : false,
    })
    local.current = stream
    update((previous) => ({ ...previous, localStream: stream }))
    return stream
  }, [update])

  /** Builds the peer connection with our tracks; the caller then makes the offer. */
  const connect = useCallback(async (makeOffer: boolean) => {
    const { iceServers } = await queryClient.fetchQuery(iceServersQuery)
    const connection = new RTCPeerConnection({ iceServers: iceServers as RTCIceServer[] })
    peer.current = connection
    for (const track of local.current?.getTracks() ?? []) {
      void tuneVideoSender(connection.addTrack(track, local.current!))
    }
    connection.onicecandidate = (event) => {
      if (event.candidate) signal({ candidate: event.candidate.toJSON() })
    }
    connection.ontrack = (event) => {
      update((previous) => ({ ...previous, remoteStream: event.streams[0] }))
    }
    connection.onconnectionstatechange = () => {
      if (connection.connectionState === 'connected' && current.current.phase === 'connecting') {
        update((previous) => ({ ...previous, phase: 'active', connectedAt: Date.now() }))
      } else if (connection.connectionState === 'failed') {
        const { callId } = current.current
        if (callId) realtime.sendCall({ type: 'call.hangup', callId })
        finish('failed')
      }
    }
    if (makeOffer) {
      const offer = await connection.createOffer()
      await connection.setLocalDescription(offer)
      signal({ sdp: { type: offer.type, sdp: offer.sdp } })
    }
    for (const payload of earlySignals.current.splice(0)) await applyRemoteRef.current(payload)
  }, [finish, queryClient, realtime, signal, update])

  const applyRemote = useCallback(async (payload: SignalPayload) => {
    const connection = peer.current
    if (!connection) {
      // The offer can arrive while we are still building the connection (fetching ICE servers).
      earlySignals.current.push(payload)
      return
    }
    if (payload.sdp) {
      await connection.setRemoteDescription(payload.sdp)
      for (const candidate of pendingCandidates.current.splice(0)) await connection.addIceCandidate(candidate)
      if (payload.sdp.type === 'offer') {
        const answer = await connection.createAnswer()
        await connection.setLocalDescription(answer)
        signal({ sdp: { type: answer.type, sdp: answer.sdp } })
      }
    } else if (payload.candidate) {
      if (connection.remoteDescription) await connection.addIceCandidate(payload.candidate)
      else pendingCandidates.current.push(payload.candidate)
    }
  }, [signal])

  useEffect(() => {
    applyRemoteRef.current = applyRemote
  }, [applyRemote])

  useEffect(() => {
    const handle = (frame: CallFrame) => {
      const call = current.current
      switch (frame.type) {
        case 'call.ringing':
          if (call.phase === 'outgoing' && call.channelId === frame.channelId) {
            update({ ...call, callId: frame.callId, peerName: frame.peer?.displayName ?? call.peerName })
          }
          break
        case 'call.incoming':
          // Busy here (another call in this tab): the server already rejects real overlaps.
          if (call.phase === 'idle' || call.phase === 'ended') {
            clearTimeout(endedTimer.current)
            update({ ...idleCall, phase: 'incoming', callId: frame.callId, channelId: frame.channelId,
              peerName: frame.from?.displayName, video: frame.video })
          }
          break
        case 'call.accepted':
          if (call.callId === frame.callId && (call.phase === 'outgoing' || call.phase === 'incoming')) {
            const caller = call.phase === 'outgoing'
            update({ ...call, phase: 'connecting' })
            void connect(caller).catch(() => finish('failed'))
          }
          break
        case 'call.signal':
          if (call.callId === frame.callId && frame.payload) void applyRemote(frame.payload).catch(() => undefined)
          break
        case 'call.ended':
          if (call.callId === frame.callId && call.phase !== 'ended' && call.phase !== 'idle') {
            finish(frame.reason ?? 'hangup')
          }
          break
      }
    }
    const offCall = realtime.onCall(handle)
    // A refused call.start arrives as an error frame for that channel, before any callId exists.
    const offError = realtime.onError((error) => {
      const call = current.current
      if (call.phase === 'outgoing' && !call.callId && error.channelId === call.channelId) finish(error.code)
    })
    return () => {
      offCall()
      offError()
    }
  }, [applyRemote, connect, finish, realtime, update])

  useEffect(() => () => {
    clearTimeout(endedTimer.current)
    release()
  }, [release])

  const actions = useMemo<CallActions>(() => ({
    start: (channelId, peerName, video) => {
      if (current.current.phase !== 'idle' && current.current.phase !== 'ended') return
      clearTimeout(endedTimer.current)
      update({ ...idleCall, phase: 'outgoing', channelId, peerName, video })
      // Ask for the microphone first, so permission prompts happen before the other side rings.
      openMedia(video).then(
        () => {
          if (!realtime.sendCall({ type: 'call.start', channelId, video })) finish('offline')
        },
        () => finish('media_denied'),
      )
    },
    accept: () => {
      const call = current.current
      if (call.phase !== 'incoming' || !call.callId) return
      const callId = call.callId
      openMedia(call.video).then(
        () => {
          if (!realtime.sendCall({ type: 'call.accept', callId })) finish('offline')
        },
        () => {
          realtime.sendCall({ type: 'call.decline', callId })
          finish('media_denied')
        },
      )
    },
    decline: () => {
      const { callId } = current.current
      if (callId) realtime.sendCall({ type: 'call.decline', callId })
      finish('declined')
    },
    hangup: () => {
      const { callId, phase } = current.current
      if (callId) realtime.sendCall({ type: 'call.hangup', callId })
      finish(phase === 'outgoing' ? 'cancelled' : 'hangup')
    },
    toggleMute: () => {
      const muted = !current.current.muted
      local.current?.getAudioTracks().forEach((track) => { track.enabled = !muted })
      update((previous) => ({ ...previous, muted }))
    },
    toggleCamera: () => {
      const cameraOff = !current.current.cameraOff
      local.current?.getVideoTracks().forEach((track) => { track.enabled = !cameraOff })
      update((previous) => ({ ...previous, cameraOff }))
    },
  }), [finish, openMedia, realtime, update])

  const value = useMemo(() => ({ state, actions }), [state, actions])

  return (
    <CallContext.Provider value={value}>
      {children}
      <CallOverlay />
    </CallContext.Provider>
  )
}
