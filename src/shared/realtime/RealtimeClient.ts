import type { Schemas } from '@/shared/api/client'

export type ChannelEvent = Schemas['ChannelEventEnvelope']
export type ConnectionStatus = 'idle' | 'connecting' | 'open' | 'reconnecting' | 'ended'
export type Presence = 'online' | 'offline'
/** Someone is typing in a channel this tab is subscribed to (ephemeral, about 2 s apart). */
export type TypingSignal = { channelId: string; userId: string; displayName: string }
/** A server channel got a new message (sent to tabs watching that server). */
export type ActivitySignal = { serverId: string; channelId: string }
export type WatchSet = { servers: string[]; users: string[] }
/** Call signalling from the server (see asyncapi: call.ringing, call.incoming, call.accepted, call.signal, call.ended). */
export type CallFrame = {
  type: 'call.ringing' | 'call.incoming' | 'call.accepted' | 'call.signal' | 'call.ended'
  callId: string
  channelId: string
  video: boolean
  peer?: { id: string; displayName: string }
  from?: { id: string; displayName: string }
  payload?: SignalPayload
  reason?: string
}
export type SignalPayload = { sdp?: RTCSessionDescriptionInit; candidate?: RTCIceCandidateInit }
export type ErrorFrame = { code: string; message: string; channelId?: string }

export type ChannelListener = {
  /** The server registered the route; events after `head` will be pushed. */
  onSubscribed: (head: string) => void
  onEvent: (event: ChannelEvent) => void
  /** The server ended the subscription (access revoked, channel deleted, …). */
  onUnsubscribed: (reason: string) => void
  /** The client fell behind or missed events and must reload a snapshot. */
  onResync: () => void
  onError?: (code: string) => void
}

type ServerFrame =
  | { type: 'subscribed'; channelId: string; head: string }
  | { type: 'event'; event: ChannelEvent }
  | { type: 'unsubscribed'; channelId: string; reason: string }
  | { type: 'error'; code: string; message: string; channelId?: string }
  | { type: 'pong' }
  | { type: 'hint'; topic: string }
  | { type: 'watching'; servers: string[]; presence: { userId: string; status: Presence }[] }
  | { type: 'presence'; userId: string; status: Presence }
  | ({ type: 'typing' } & TypingSignal)
  | ({ type: 'activity' } & ActivitySignal)

const CLOSE_SESSION_ENDED = 4001
const CLOSE_TOO_MANY_CONNECTIONS = 4008
const CLOSE_RESYNC_REQUIRED = 4009
const HEARTBEAT_MS = 25_000
const BACKOFF_BASE_MS = 1_000
const BACKOFF_MAX_MS = 30_000

/**
 * One WebSocket per tab, shared by every channel view. Reconnects with exponential backoff and full
 * jitter, re-subscribes everything after a reconnect (each subscriber then catches up from its own
 * cursor), sends heartbeats and maps close codes to recovery actions.
 */
export class RealtimeClient {
  private socket: WebSocket | null = null
  private readonly listeners = new Map<string, Set<ChannelListener>>()
  private readonly statusListeners = new Set<(status: ConnectionStatus) => void>()
  private readonly hintListeners = new Set<(topic: string) => void>()
  private readonly presenceListeners = new Set<() => void>()
  private readonly typingListeners = new Set<(signal: TypingSignal) => void>()
  private readonly activityListeners = new Set<(signal: ActivitySignal) => void>()
  private readonly callListeners = new Set<(frame: CallFrame) => void>()
  private readonly errorListeners = new Set<(error: ErrorFrame) => void>()
  private readonly presence = new Map<string, Presence>()
  private watchSet: WatchSet = { servers: [], users: [] }
  private presenceVersion = 0
  private status: ConnectionStatus = 'idle'
  private attempt = 0
  private heartbeat: ReturnType<typeof setInterval> | undefined
  private reconnectTimer: ReturnType<typeof setTimeout> | undefined
  private readonly url: string
  private readonly onSessionEnded: () => void

  constructor(options: { url?: string; onSessionEnded?: () => void } = {}) {
    this.url = options.url ?? defaultUrl()
    this.onSessionEnded = options.onSessionEnded ?? (() => undefined)
  }

  subscribe(channelId: string, listener: ChannelListener): () => void {
    let set = this.listeners.get(channelId)
    if (!set) {
      set = new Set()
      this.listeners.set(channelId, set)
    }
    set.add(listener)
    if (this.status === 'idle' || this.status === 'ended') {
      this.connect()
    } else if (this.status === 'open') {
      // A second view of an already subscribed channel still needs its own head to catch up from.
      this.send({ type: 'subscribe', channelId })
    }
    return () => {
      const current = this.listeners.get(channelId)
      current?.delete(listener)
      if (current && current.size === 0) {
        this.listeners.delete(channelId)
        if (this.status === 'open') this.send({ type: 'unsubscribe', channelId })
      }
    }
  }

  /**
   * Per-user "refetch" hints (friend requests, new conversations). Keeps the socket open even without
   * channel subscriptions. Hints carry no state and may be lost; callers also refetch on reconnect.
   */
  onHint(listener: (topic: string) => void): () => void {
    this.hintListeners.add(listener)
    if (this.status === 'idle' || this.status === 'ended') this.connect()
    return () => {
      this.hintListeners.delete(listener)
    }
  }

  /**
   * Declares the servers (channel activity) and people (presence) this tab cares about. Replaces the
   * previous set; re-sent after every reconnect. The server filters out anything not allowed.
   */
  watch(set: WatchSet): void {
    this.watchSet = set
    if (this.status === 'open') this.send({ type: 'watch', ...set })
  }

  /** Increases on every presence change (a cheap snapshot for useSyncExternalStore). */
  getPresenceVersion(): number {
    return this.presenceVersion
  }

  getPresence(userId: string): Presence | undefined {
    return this.presence.get(userId)
  }

  onPresence(listener: () => void): () => void {
    this.presenceListeners.add(listener)
    return () => this.presenceListeners.delete(listener)
  }

  /** Tells the channel's other subscribers we are typing (the server throttles too). */
  sendTyping(channelId: string): void {
    this.send({ type: 'typing', channelId })
  }

  onTyping(listener: (signal: TypingSignal) => void): () => void {
    this.typingListeners.add(listener)
    return () => this.typingListeners.delete(listener)
  }

  onActivity(listener: (signal: ActivitySignal) => void): () => void {
    this.activityListeners.add(listener)
    return () => this.activityListeners.delete(listener)
  }

  private setPresence(userId: string, status: Presence): void {
    if (this.presence.get(userId) === status) return
    this.presence.set(userId, status)
    this.presenceVersion += 1
    this.presenceListeners.forEach((listener) => listener())
  }

  /** Call signalling frames; also keeps the socket open (incoming calls can arrive on any page). */
  onCall(listener: (frame: CallFrame) => void): () => void {
    this.callListeners.add(listener)
    if (this.status === 'idle' || this.status === 'ended') this.connect()
    return () => this.callListeners.delete(listener)
  }

  /** Every error frame, including those about calls (which are not tied to a channel subscription). */
  onError(listener: (error: ErrorFrame) => void): () => void {
    this.errorListeners.add(listener)
    return () => this.errorListeners.delete(listener)
  }

  /** Sends a call frame; false if the socket is not open (the caller shows an error). */
  sendCall(frame: { type: string } & Record<string, unknown>): boolean {
    if (this.socket?.readyState !== WebSocket.OPEN) return false
    this.socket.send(JSON.stringify(frame))
    return true
  }

  getStatus(): ConnectionStatus {
    return this.status
  }

  onStatus(listener: (status: ConnectionStatus) => void): () => void {
    this.statusListeners.add(listener)
    return () => this.statusListeners.delete(listener)
  }

  /** Stops reconnecting and closes the socket (logout, tests). */
  close(): void {
    this.setStatus('ended')
    clearTimeout(this.reconnectTimer)
    clearInterval(this.heartbeat)
    this.socket?.close(1000, 'client closed')
    this.socket = null
  }

  private connect(): void {
    clearTimeout(this.reconnectTimer)
    this.setStatus(this.attempt === 0 ? 'connecting' : 'reconnecting')
    const socket = new WebSocket(this.url)
    this.socket = socket

    socket.onopen = () => {
      if (this.socket !== socket) return
      this.attempt = 0
      this.setStatus('open')
      for (const channelId of this.listeners.keys()) this.send({ type: 'subscribe', channelId })
      if (this.watchSet.servers.length || this.watchSet.users.length) this.send({ type: 'watch', ...this.watchSet })
      clearInterval(this.heartbeat)
      this.heartbeat = setInterval(() => this.send({ type: 'ping' }), HEARTBEAT_MS)
    }
    socket.onmessage = (message) => {
      if (this.socket === socket) this.dispatch(message.data)
    }
    socket.onclose = (event) => {
      if (this.socket !== socket) return
      clearInterval(this.heartbeat)
      this.socket = null
      this.handleClose(event.code)
    }
  }

  private handleClose(code: number): void {
    if (this.status === 'ended') return
    if (code === CLOSE_SESSION_ENDED) {
      this.setStatus('ended')
      this.onSessionEnded()
      return
    }
    if (code === CLOSE_RESYNC_REQUIRED) {
      this.forEachListener((listener) => listener.onResync())
    }
    if (this.listeners.size === 0 && this.hintListeners.size === 0 && this.callListeners.size === 0) {
      this.setStatus('idle')
      return
    }
    this.attempt += 1
    // Full jitter avoids a thundering herd of reconnects after a server restart.
    const cap = Math.min(BACKOFF_MAX_MS, BACKOFF_BASE_MS * 2 ** (this.attempt - 1))
    const delay = code === CLOSE_TOO_MANY_CONNECTIONS ? BACKOFF_MAX_MS : Math.random() * cap
    this.setStatus('reconnecting')
    this.reconnectTimer = setTimeout(() => this.connect(), delay)
  }

  private dispatch(data: unknown): void {
    let frame: ServerFrame
    try {
      frame = JSON.parse(String(data)) as ServerFrame
    } catch {
      return
    }
    if (typeof frame.type === 'string' && frame.type.startsWith('call.')) {
      this.callListeners.forEach((listener) => listener(frame as unknown as CallFrame))
      return
    }
    switch (frame.type) {
      case 'subscribed':
        this.listeners.get(frame.channelId)?.forEach((l) => l.onSubscribed(frame.head))
        break
      case 'event':
        this.listeners.get(frame.event.channelId)?.forEach((l) => l.onEvent(frame.event))
        break
      case 'unsubscribed':
        this.listeners.get(frame.channelId)?.forEach((l) => l.onUnsubscribed(frame.reason))
        break
      case 'watching':
        frame.presence.forEach(({ userId, status }) => this.setPresence(userId, status))
        break
      case 'presence':
        this.setPresence(frame.userId, frame.status)
        break
      case 'typing':
        this.typingListeners.forEach((listener) => listener(frame))
        break
      case 'activity':
        this.activityListeners.forEach((listener) => listener(frame))
        break
      case 'hint':
        this.hintListeners.forEach((listener) => listener(frame.topic))
        break
      case 'error':
        this.errorListeners.forEach((listener) => listener(frame))
        if (frame.channelId) this.listeners.get(frame.channelId)?.forEach((l) => l.onError?.(frame.code))
        break
      default:
        break
    }
  }

  private send(frame: Record<string, unknown>): void {
    if (this.socket?.readyState === WebSocket.OPEN) this.socket.send(JSON.stringify(frame))
  }

  private forEachListener(action: (listener: ChannelListener) => void): void {
    this.listeners.forEach((set) => set.forEach(action))
  }

  private setStatus(status: ConnectionStatus): void {
    if (this.status === status) return
    this.status = status
    this.statusListeners.forEach((listener) => listener(status))
  }
}

function defaultUrl(): string {
  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:'
  return `${protocol}//${window.location.host}/ws/v1`
}
