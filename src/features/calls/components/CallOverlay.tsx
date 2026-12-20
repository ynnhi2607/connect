import { useEffect, useRef, useState } from 'react'
import { Mic, MicOff, Phone, PhoneOff, Video, VideoOff } from 'lucide-react'
import { reasonText, useCall } from '../context'

function useElapsed(since: number | undefined) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    if (!since) return
    const timer = setInterval(() => setNow(Date.now()), 1_000)
    return () => clearInterval(timer)
  }, [since])
  if (!since) return null
  const seconds = Math.max(0, Math.floor((now - since) / 1000))
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
}

/** Attaches a MediaStream to a <video>/<audio> element. */
function useStream<T extends HTMLMediaElement>(stream: MediaStream | undefined) {
  const ref = useRef<T>(null)
  useEffect(() => {
    if (ref.current) ref.current.srcObject = stream ?? null
  }, [stream])
  return ref
}

/** Incoming call prompt and the in-call bar, shown on every page. */
export function CallOverlay() {
  const { state, actions } = useCall()
  const elapsed = useElapsed(state.connectedAt)
  const remoteVideo = useStream<HTMLVideoElement>(state.remoteStream)
  const localVideo = useStream<HTMLVideoElement>(state.localStream)
  const remoteAudio = useStream<HTMLAudioElement>(state.remoteStream)

  if (state.phase === 'idle') return null

  if (state.phase === 'incoming') {
    return (
      <div className="call-incoming" role="alertdialog" aria-labelledby="call-incoming-title">
        <p id="call-incoming-title" className="call-incoming-title">
          {state.peerName ?? 'Someone'} is calling…
        </p>
        <p className="call-incoming-kind">{state.video ? 'Video call' : 'Voice call'}</p>
        <div className="call-actions">
          <button type="button" className="call-button call-button-accept" onClick={actions.accept} aria-label="Accept call">
            <Phone size={18} aria-hidden="true" /> Accept
          </button>
          <button type="button" className="call-button call-button-hangup" onClick={actions.decline} aria-label="Decline call">
            <PhoneOff size={18} aria-hidden="true" /> Decline
          </button>
        </div>
      </div>
    )
  }

  const status = state.phase === 'outgoing' ? 'Calling…'
    : state.phase === 'connecting' ? 'Connecting…'
      : state.phase === 'ended' ? reasonText(state.endReason)
        : elapsed ?? 'Connected'

  return (
    <section className={`call-bar${state.video ? ' call-bar-video' : ''}`} aria-label="Call">
      {state.video && state.phase !== 'ended' ? (
        <div className="call-videos">
          <video ref={remoteVideo} className="call-video-remote" autoPlay playsInline aria-label={`${state.peerName} video`} />
          <video ref={localVideo} className="call-video-local" autoPlay playsInline muted aria-label="Your video" />
        </div>
      ) : (
        <audio ref={remoteAudio} autoPlay />
      )}
      <div className="call-bar-row">
        <div className="call-who">
          <span className="call-peer">{state.peerName}</span>
          <span className="call-status" role="status">{status}</span>
        </div>
        {state.phase !== 'ended' ? (
          <div className="call-actions">
            <button type="button" className="call-button" onClick={actions.toggleMute}
              aria-label={state.muted ? 'Unmute' : 'Mute'} aria-pressed={state.muted}>
              {state.muted ? <MicOff size={18} aria-hidden="true" /> : <Mic size={18} aria-hidden="true" />}
            </button>
            {state.video ? (
              <button type="button" className="call-button" onClick={actions.toggleCamera}
                aria-label={state.cameraOff ? 'Turn camera on' : 'Turn camera off'} aria-pressed={state.cameraOff}>
                {state.cameraOff ? <VideoOff size={18} aria-hidden="true" /> : <Video size={18} aria-hidden="true" />}
              </button>
            ) : null}
            <button type="button" className="call-button call-button-hangup" onClick={actions.hangup} aria-label="Hang up">
              <PhoneOff size={18} aria-hidden="true" />
            </button>
          </div>
        ) : null}
      </div>
    </section>
  )
}
