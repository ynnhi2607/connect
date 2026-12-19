import { Phone, Video } from 'lucide-react'
import { useCall } from '../context'

/** Voice and video call buttons for a 1:1 conversation header. */
export function CallButtons({ channelId, peerName }: { channelId: string; peerName: string }) {
  const { state, actions } = useCall()
  const busy = state.phase !== 'idle' && state.phase !== 'ended'
  return (
    <span className="call-header-buttons">
      <button type="button" className="icon-button" disabled={busy} aria-label="Start voice call" title="Start voice call"
        onClick={() => actions.start(channelId, peerName, false)}>
        <Phone size={18} aria-hidden="true" />
      </button>
      <button type="button" className="icon-button" disabled={busy} aria-label="Start video call" title="Start video call"
        onClick={() => actions.start(channelId, peerName, true)}>
        <Video size={18} aria-hidden="true" />
      </button>
    </span>
  )
}
