import { useEffect, useRef, useState } from 'react'
import { useMarkRead } from '@/features/notifications/api'

const SETTLE_MS = 600

/**
 * Marks the channel read up to the newest message while the reader can actually see it: the tab is
 * visible and the timeline is scrolled to the bottom. Requests are debounced, only ever move forward,
 * and the server caps them at the channel head.
 */
export function useReadTracker(channelId: string, latestSeq: string | undefined, atBottom: boolean) {
  const markRead = useMarkRead()
  const mutate = markRead.mutate
  const sent = useRef(0n)
  const [visible, setVisible] = useState(() => document.visibilityState === 'visible')

  useEffect(() => {
    const update = () => setVisible(document.visibilityState === 'visible')
    document.addEventListener('visibilitychange', update)
    return () => document.removeEventListener('visibilitychange', update)
  }, [])

  useEffect(() => {
    if (!latestSeq || !atBottom || !visible || BigInt(latestSeq) <= sent.current) return
    const timer = setTimeout(() => {
      sent.current = BigInt(latestSeq)
      mutate({ channelId, seq: latestSeq })
    }, SETTLE_MS)
    return () => clearTimeout(timer)
  }, [channelId, latestSeq, atBottom, visible, mutate])
}
