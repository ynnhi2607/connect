import { Volume2 } from 'lucide-react'
import { NavLink } from 'react-router'
import type { ChannelView } from '@/features/community/api'
import { useVoiceStates } from '../api'
import { useVoice } from '../context'

/**
 * Voice channels of a server with the people in them. Clicking a channel opens it and joins; the live
 * participant list is used for the channel we are in, the polled one for the others.
 */
export function VoiceChannelList({ serverId, channels }: { serverId: string; channels: ChannelView[] }) {
  const { state, actions } = useVoice()
  const states = useVoiceStates(serverId, channels.length > 0)
  if (channels.length === 0) return null

  return (
    <>
      <div className="channel-group-title"><span>Voice channels</span></div>
      <ul>
        {channels.map((channel) => {
          const here = state.channelId === channel.id && state.status !== 'idle'
          const people = here
            ? state.participants.map((p) => ({ id: p.identity, name: p.name, speaking: p.speaking }))
            : (states.data?.find((s) => s.channelId === channel.id)?.participants ?? [])
              .map((p) => ({ id: p.userId, name: p.displayName, speaking: false }))
          return (
            <li key={channel.id}>
              <NavLink className="channel-link" to={`/app/servers/${serverId}/channels/${channel.id}`}
                onClick={() => void actions.join(serverId, channel.id, channel.name ?? '')}>
                <Volume2 size={16} aria-hidden="true" /> {channel.name}
              </NavLink>
              {people.length ? (
                <ul className="voice-occupants" aria-label={`In ${channel.name}`}>
                  {people.map((person) => (
                    <li key={person.id} className={person.speaking ? 'voice-speaking' : undefined}>{person.name}</li>
                  ))}
                </ul>
              ) : null}
            </li>
          )
        })}
      </ul>
    </>
  )
}
