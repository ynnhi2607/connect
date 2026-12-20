import { useCallback, useEffect, useRef, useState } from 'react'
import { useRealtime } from '@/shared/realtime/context'

/** A typist disappears this long after their last signal (they send one about every 2-3 s). */
const VISIBLE_MS = 6_000
const SEND_EVERY_MS = 2_500

type Typist = { name: string; until: number }

/**
 * Who else is typing in a channel, and a throttled `notify` for our own keystrokes. Typing is
 * ephemeral: nothing is stored, a lost signal just hides the indicator a little early.
 */
export function useTyping(channelId: string, myUserId: string | undefined) {
  const realtime = useRealtime()
  const [typists, setTypists] = useState<Map<string, Typist>>(new Map())
  const lastSent = useRef(0)

  useEffect(() => {
    const off = realtime.onTyping((signal) => {
      if (signal.channelId !== channelId || signal.userId === myUserId) return
      setTypists((current) => new Map(current).set(signal.userId,
        { name: signal.displayName, until: Date.now() + VISIBLE_MS }))
    })
    const sweep = setInterval(() => {
      setTypists((current) => {
        const now = Date.now()
        const live = [...current].filter(([, typist]) => typist.until > now)
        return live.length === current.size ? current : new Map(live)
      })
    }, 1_000)
    return () => {
      off()
      clearInterval(sweep)
    }
  }, [realtime, channelId, myUserId])

  const notify = useCallback(() => {
    const now = Date.now()
    if (now - lastSent.current < SEND_EVERY_MS) return
    lastSent.current = now
    realtime.sendTyping(channelId)
  }, [realtime, channelId])

  /** Their message arrived, so they stopped typing. */
  const stopped = useCallback((userId: string) => {
    setTypists((current) => {
      if (!current.has(userId)) return current
      const next = new Map(current)
      next.delete(userId)
      return next
    })
  }, [])

  return { names: [...typists.values()].map((typist) => typist.name), notify, stopped }
}

export function typingText(names: string[]): string | null {
  if (names.length === 0) return null
  if (names.length === 1) return `${names[0]} is typing…`
  if (names.length === 2) return `${names[0]} and ${names[1]} are typing…`
  return 'Several people are typing…'
}
