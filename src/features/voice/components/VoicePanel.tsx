import { Headphones, HeadphoneOff, Mic, MicOff, MonitorUp, PhoneOff } from 'lucide-react'
import { useVoice } from '../context'

/** "Voice connected" bar at the bottom of the sidebar, shown while in a voice channel. */
export function VoicePanel() {
  const { state, actions } = useVoice()
  if (state.status === 'idle') {
    return state.notice ? <p className="voice-notice" role="status">{state.notice}</p> : null
  }
  return (
    <section className="voice-panel" aria-label="Voice connection">
      <div className="voice-panel-info">
        <span className="voice-panel-status" role="status">
          {state.status === 'connecting' ? 'Connecting…' : 'Voice connected'}
        </span>
        <span className="voice-panel-channel">{state.channelName}</span>
      </div>
      <div className="voice-panel-actions">
        <button type="button" className="icon-button" onClick={actions.toggleMic} disabled={state.status !== 'connected'}
          aria-label={state.micEnabled ? 'Mute microphone' : 'Unmute microphone'} aria-pressed={!state.micEnabled}>
          {state.micEnabled ? <Mic size={16} aria-hidden="true" /> : <MicOff size={16} aria-hidden="true" />}
        </button>
        <button type="button" className="icon-button" onClick={actions.toggleDeafen} disabled={state.status !== 'connected'}
          aria-label={state.deafened ? 'Undeafen' : 'Deafen'} aria-pressed={state.deafened}>
          {state.deafened ? <HeadphoneOff size={16} aria-hidden="true" /> : <Headphones size={16} aria-hidden="true" />}
        </button>
        <button type="button" className="icon-button" onClick={actions.toggleScreenShare}
          disabled={state.status !== 'connected'}
          aria-label={state.screenSharing ? 'Stop sharing your screen' : 'Share your screen'} aria-pressed={state.screenSharing}>
          <MonitorUp size={16} aria-hidden="true" />
        </button>
        <button type="button" className="icon-button icon-button-danger" onClick={actions.leave} aria-label="Leave voice channel">
          <PhoneOff size={16} aria-hidden="true" />
        </button>
      </div>
    </section>
  )
}
