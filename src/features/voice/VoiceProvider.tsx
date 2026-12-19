import { type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import type { Participant, Room, Track } from 'livekit-client'
import { messageForError } from '@/shared/api/messages'
import { fetchVoiceToken, voiceKeys } from './api'
import { idleVoice, type VoiceActions, VoiceContext, type VoiceParticipantView, type VoiceState } from './context'
import './voice.css'

type LiveKit = typeof import('livekit-client')

/**
 * One voice channel at a time, for the whole app (it keeps playing while you browse other channels).
 * Media goes through the LiveKit SFU; the backend only hands out a short-lived token for the room and
 * removes people who lose access. The LiveKit client is loaded on first use, so it does not weigh on
 * the initial bundle.
 */
export function VoiceProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient()
  const [state, setState] = useState<VoiceState>(idleVoice)
  const room = useRef<Room | null>(null)
  const audio = useRef<HTMLDivElement>(null)
  const deafened = useRef(false)

  const refreshStates = useCallback((serverId: string | undefined) => {
    if (serverId) void queryClient.invalidateQueries({ queryKey: voiceKeys.states(serverId) })
  }, [queryClient])

  const snapshot = useCallback((lk: LiveKit, current: Room) => {
    const view = (participant: Participant, isLocal: boolean): VoiceParticipantView => ({
      identity: participant.identity,
      name: participant.name || participant.identity,
      isLocal,
      speaking: participant.isSpeaking,
      micEnabled: participant.isMicrophoneEnabled,
      screenTrack: participant.getTrackPublication(lk.Track.Source.ScreenShare)?.track as Track | undefined,
    })
    setState((previous) => ({
      ...previous,
      micEnabled: current.localParticipant.isMicrophoneEnabled,
      screenSharing: current.localParticipant.isScreenShareEnabled,
      participants: [view(current.localParticipant, true),
        ...[...current.remoteParticipants.values()].map((participant) => view(participant, false))],
    }))
  }, [])

  const join = useCallback<VoiceActions['join']>(async (serverId, channelId, channelName) => {
    if (room.current) {
      if (state.channelId === channelId) return
      void room.current.disconnect()
    }
    setState({ ...idleVoice, status: 'connecting', serverId, channelId, channelName })
    try {
      const [grant, lk] = await Promise.all([fetchVoiceToken(channelId), import('livekit-client')])
      const current = new lk.Room({ adaptiveStream: true, dynacast: true })
      room.current = current
      const refresh = () => snapshot(lk, current)
      for (const event of [lk.RoomEvent.ParticipantConnected, lk.RoomEvent.ParticipantDisconnected,
        lk.RoomEvent.ActiveSpeakersChanged, lk.RoomEvent.TrackMuted, lk.RoomEvent.TrackUnmuted,
        lk.RoomEvent.LocalTrackPublished, lk.RoomEvent.LocalTrackUnpublished, lk.RoomEvent.TrackPublished,
        lk.RoomEvent.TrackUnpublished]) {
        current.on(event, refresh)
      }
      current.on(lk.RoomEvent.TrackSubscribed, (track: Track) => {
        if (track.kind === lk.Track.Kind.Audio) {
          const element = track.attach()
          element.muted = deafened.current
          audio.current?.appendChild(element)
        }
        refresh()
      })
      current.on(lk.RoomEvent.TrackUnsubscribed, (track: Track) => {
        track.detach().forEach((element) => element.remove())
        refresh()
      })
      current.on(lk.RoomEvent.Disconnected, (reason?: number) => {
        if (room.current !== current) return
        room.current = null
        const removed = reason === lk.DisconnectReason.PARTICIPANT_REMOVED || reason === lk.DisconnectReason.ROOM_DELETED
        setState({ ...idleVoice, notice: removed ? 'You were disconnected from the voice channel.' : undefined })
        refreshStates(serverId)
      })

      await current.connect(grant.url, grant.token)
      setState((previous) => ({ ...previous, status: 'connected' }))
      try {
        await current.localParticipant.setMicrophoneEnabled(true)
      } catch {
        setState((previous) => ({ ...previous, notice: 'Microphone access was denied; you are muted.' }))
      }
      refresh()
      refreshStates(serverId)
    } catch (error) {
      void room.current?.disconnect()
      room.current = null
      setState({ ...idleVoice, notice: messageForError(error) })
    }
  }, [refreshStates, snapshot, state.channelId])

  const actions = useMemo<VoiceActions>(() => ({
    join,
    leave: () => {
      void room.current?.disconnect()
    },
    toggleMic: () => {
      const current = room.current
      if (!current) return
      void current.localParticipant.setMicrophoneEnabled(!current.localParticipant.isMicrophoneEnabled)
        .then(() => setState((previous) => ({ ...previous, micEnabled: current.localParticipant.isMicrophoneEnabled })))
    },
    toggleDeafen: () => {
      deafened.current = !deafened.current
      audio.current?.querySelectorAll('audio').forEach((element) => { element.muted = deafened.current })
      setState((previous) => ({ ...previous, deafened: deafened.current }))
    },
    toggleScreenShare: () => {
      const current = room.current
      if (!current) return
      current.localParticipant.setScreenShareEnabled(!current.localParticipant.isScreenShareEnabled)
        .then(() => setState((previous) => ({ ...previous, screenSharing: current.localParticipant.isScreenShareEnabled })))
        .catch(() => undefined) // the user cancelled the picker
    },
  }), [join])

  useEffect(() => () => {
    void room.current?.disconnect()
  }, [])

  const value = useMemo(() => ({ state, actions }), [state, actions])
  return (
    <VoiceContext.Provider value={value}>
      {children}
      <div ref={audio} hidden />
    </VoiceContext.Provider>
  )
}
