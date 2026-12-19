import { createContext, useContext } from 'react'
import type { Track } from 'livekit-client'

export type VoiceParticipantView = {
  identity: string
  name: string
  isLocal: boolean
  speaking: boolean
  micEnabled: boolean
  /** Their screen share, when they are sharing and we are subscribed. */
  screenTrack?: Track
}

export type VoiceState = {
  status: 'idle' | 'connecting' | 'connected'
  serverId?: string
  channelId?: string
  channelName?: string
  micEnabled: boolean
  deafened: boolean
  screenSharing: boolean
  participants: VoiceParticipantView[]
  /** Something the user should know about the last connection (removed, failed, ...). */
  notice?: string
}

export type VoiceActions = {
  join: (serverId: string, channelId: string, channelName: string) => Promise<void>
  leave: () => void
  toggleMic: () => void
  toggleDeafen: () => void
  toggleScreenShare: () => void
}

export const idleVoice: VoiceState = {
  status: 'idle', micEnabled: false, deafened: false, screenSharing: false, participants: [],
}

export const VoiceContext = createContext<{ state: VoiceState; actions: VoiceActions } | null>(null)

export function useVoice() {
  const value = useContext(VoiceContext)
  if (!value) throw new Error('useVoice must be used inside <VoiceProvider>')
  return value
}
