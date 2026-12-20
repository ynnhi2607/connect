import { createContext, useContext } from 'react'

export type CallPhase = 'idle' | 'outgoing' | 'incoming' | 'connecting' | 'active' | 'ended'

export type CallState = {
  phase: CallPhase
  callId?: string
  channelId?: string
  peerName?: string
  video: boolean
  /** Why the last call ended (shown briefly), e.g. declined, busy, dm_blocked. */
  endReason?: string
  /** When media started flowing (for the timer). */
  connectedAt?: number
  muted: boolean
  cameraOff: boolean
  localStream?: MediaStream
  remoteStream?: MediaStream
}

export type CallActions = {
  start: (channelId: string, peerName: string, video: boolean) => void
  accept: () => void
  decline: () => void
  hangup: () => void
  toggleMute: () => void
  toggleCamera: () => void
}

export const idleCall: CallState = { phase: 'idle', video: false, muted: false, cameraOff: false }

export const CallContext = createContext<{ state: CallState; actions: CallActions } | null>(null)

export function useCall() {
  const value = useContext(CallContext)
  if (!value) throw new Error('useCall must be used inside <CallProvider>')
  return value
}

const REASONS: Record<string, string> = {
  hangup: 'Call ended',
  cancelled: 'Call cancelled',
  declined: 'Call declined',
  busy: 'They are on another call',
  timeout: 'No answer',
  unavailable: 'They are offline',
  disconnected: 'Connection lost',
  answered_elsewhere: 'Answered on another device',
  failed: 'Could not connect the call',
  media_denied: 'Microphone or camera access was denied',
  dm_blocked: 'You cannot call this person',
  already_in_call: 'You are already in a call',
  not_a_direct_conversation: 'Only one-to-one conversations can be called',
  rate_limited: 'Too many calls, try again shortly',
  service_unavailable: 'Calls are temporarily unavailable',
  offline: 'You are offline',
}

export const reasonText = (reason: string | undefined) => (reason ? REASONS[reason] ?? 'Call ended' : 'Call ended')
