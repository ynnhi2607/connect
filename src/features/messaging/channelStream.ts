import type { ChannelEvent } from '@/shared/realtime/RealtimeClient'

export type EventRange = { events: ChannelEvent[]; nextAfter: string; hasMore: boolean; head: string }

type Options = {
  /** Last sequence already reflected in the UI (the history snapshot's head). */
  cursor: string
  /** GET /events?after=&through= */
  fetchRange: (after: string, through?: string) => Promise<EventRange>
  /** Receives events strictly in sequence order, each exactly once. */
  apply: (events: ChannelEvent[]) => void
  /** The stream cannot continue safely (buffer overflow, unknown schema): reload a snapshot. */
  onResync: () => void
  maxBuffered?: number
}

export const SUPPORTED_SCHEMA_VERSION = 1

/**
 * Turns an unreliable live feed (duplicates, reordering, drops) plus an authoritative, contiguous
 * event log into an exactly-once, in-order stream for the UI:
 *
 * - events at or below the cursor are duplicates and ignored;
 * - events ahead of the cursor wait in a bounded buffer;
 * - any gap triggers a catch-up from the log instead of skipping;
 * - if the buffer overflows or an unknown schema version appears, the caller reloads a snapshot.
 */
export class ChannelStream {
  private cursor: bigint
  private readonly buffer = new Map<bigint, ChannelEvent>()
  private catchingUp = false
  private catchUpAgain = false
  private stopped = false
  private readonly maxBuffered: number
  private readonly options: Options

  constructor(options: Options) {
    this.options = options
    this.cursor = BigInt(options.cursor)
    this.maxBuffered = options.maxBuffered ?? 512
  }

  get position(): string {
    return this.cursor.toString()
  }

  /** A live event. */
  receive(event: ChannelEvent): void {
    if (this.stopped) return
    this.accept(event)
    this.drain()
    if (this.buffer.size > 0) void this.catchUp()
  }

  /** The server confirmed the subscription with its head: fetch whatever happened since the snapshot. */
  subscribed(head: string): void {
    if (BigInt(head) > this.cursor) void this.catchUp(head)
  }

  /** Heals gaps, including a lost final event detected by polling the head. */
  async catchUp(through?: string): Promise<void> {
    if (this.stopped) return
    if (this.catchingUp) {
      this.catchUpAgain = true
      return
    }
    this.catchingUp = true
    try {
      for (;;) {
        const before = this.cursor
        const page = await this.options.fetchRange(this.cursor.toString(), through)
        if (this.stopped) return
        page.events.forEach((event) => this.accept(event))
        this.drain()
        // The log is contiguous, so each page advances the cursor; stop if it does not (defensive).
        if (!page.hasMore || this.cursor === before) break
      }
    } finally {
      this.catchingUp = false
    }
    if (this.catchUpAgain) {
      this.catchUpAgain = false
      await this.catchUp()
    }
  }

  stop(): void {
    this.stopped = true
    this.buffer.clear()
  }

  private accept(event: ChannelEvent): void {
    if (event.schemaVersion !== SUPPORTED_SCHEMA_VERSION) {
      this.resync()
      return
    }
    const seq = BigInt(event.seq)
    if (seq <= this.cursor || this.buffer.has(seq)) return
    if (this.buffer.size >= this.maxBuffered) {
      this.resync()
      return
    }
    this.buffer.set(seq, event)
  }

  private drain(): void {
    const ready: ChannelEvent[] = []
    let next = this.cursor + 1n
    while (this.buffer.has(next)) {
      ready.push(this.buffer.get(next)!)
      this.buffer.delete(next)
      this.cursor = next
      next += 1n
    }
    if (ready.length > 0) this.options.apply(ready)
  }

  private resync(): void {
    if (this.stopped) return
    this.stop()
    this.options.onResync()
  }
}
