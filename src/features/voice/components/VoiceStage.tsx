import { useEffect, useRef } from 'react'
import { MicOff, Volume2 } from 'lucide-react'
import type { Track } from 'livekit-client'
import type { ChannelView } from '@/features/community/api'
import { avatarStyle, initials } from '@/features/community/utils'
import { useVoiceStates } from '../api'
import { useVoice } from '../context'

function ScreenShare({ track, name }: { track: Track; name: string }) {
  const video = useRef<HTMLVideoElement>(null)
  useEffect(() => {
    const element = video.current
    if (!element) return
    track.attach(element)
    return () => {
      track.detach(element)
    }
  }, [track])
  return (
    <figure className="voice-screen">
      <video ref={video} autoPlay playsInline muted aria-label={`${name}'s screen`} />
      <figcaption>{name}'s screen</figcaption>
    </figure>
  )
}

/** The main area of a voice channel: join prompt, then participant tiles and shared screens. */
export function VoiceStage({ serverId, channel }: { serverId: string; channel: ChannelView }) {
  const { state, actions } = useVoice()
  const states = useVoiceStates(serverId, true)
  const here = state.channelId === channel.id && state.status !== 'idle'

  if (!here) {
    const people = states.data?.find((s) => s.channelId === channel.id)?.participants ?? []
    return (
      <section className="voice-stage voice-stage-empty" aria-label={`Voice channel ${channel.name}`}>
        <span className="channel-welcome-icon" aria-hidden="true"><Volume2 size={32} /></span>
        <h2>{channel.name}</h2>
        <p>{people.length ? `${people.map((p) => p.displayName).join(', ')} ${people.length === 1 ? 'is' : 'are'} here.`
          : 'Nobody is here yet.'}</p>
        <button type="button" className="btn btn-primary" onClick={() => void actions.join(serverId, channel.id, channel.name ?? '')}>
          Join voice
        </button>
      </section>
    )
  }

  const screens = state.participants.filter((p) => p.screenTrack)
  return (
    <section className="voice-stage" aria-label={`Voice channel ${channel.name}`}>
      {screens.map((p) => <ScreenShare key={`${p.identity}-screen`} track={p.screenTrack!} name={p.name} />)}
      <ul className="voice-tiles">
        {state.participants.map((p) => (
          <li key={p.identity} className={`voice-tile${p.speaking ? ' voice-tile-speaking' : ''}`}>
            <span className="avatar voice-tile-avatar" style={avatarStyle(p.name)} aria-hidden="true">{initials(p.name)}</span>
            <span className="voice-tile-name">{p.name}{p.isLocal ? ' (you)' : ''}</span>
            {!p.micEnabled ? <MicOff size={14} aria-label="muted" /> : null}
          </li>
        ))}
      </ul>
    </section>
  )
}
