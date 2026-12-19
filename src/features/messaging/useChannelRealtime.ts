import { useEffect } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { communityKeys } from '@/features/community/api'
import { socialKeys } from '@/features/social/api'
import { api } from '@/shared/api/client'
import { useRealtime } from '@/shared/realtime/context'
import { applyEvents } from './applyEvents'
import { ChannelStream } from './channelStream'
import { type HistoryData, messagesKey } from './api'

/** Head polling interval: 15-30 s with jitter, so many tabs do not poll in lockstep. */
const headPollDelay = () => 15_000 + Math.random() * 15_000

/**
 * Keeps a channel's history cache live:
 *
 * 1. starts from the snapshot head of the loaded history (the cursor);
 * 2. subscribes; on `subscribed(head)` catches up (cursor, head] from the event log;
 * 3. applies live events in order through {@link ChannelStream} (dedupe, gap repair);
 * 4. polls the head to repair a lost final event; reloads the snapshot when told to resync.
 *
 * Re-runs whenever a new snapshot is loaded (its head changes), e.g. after a resync.
 */
export function useChannelRealtime(channelId: string, serverId: string | undefined, snapshotHead: string | undefined,
  myUserId: string | undefined) {
  const queryClient = useQueryClient()
  const realtime = useRealtime()

  useEffect(() => {
    if (snapshotHead === undefined) return
    const resync = () => void queryClient.resetQueries({ queryKey: messagesKey(channelId) })
    const stream = new ChannelStream({
      cursor: snapshotHead,
      fetchRange: async (after, through) =>
        (
          await api.GET('/api/v1/channels/{channelId}/events', {
            params: {
              path: { channelId },
              query: { after: Number(after), through: through === undefined ? undefined : Number(through) },
            },
          })
        ).data!,
      apply: (events) =>
        queryClient.setQueryData<HistoryData>(messagesKey(channelId), (current) => applyEvents(current, events, myUserId)),
      onResync: resync,
    })

    // Access changed (removed, channel or server deleted, left a group): re-read the container; its 404
    // makes the page leave.
    const accessChanged = () =>
      void queryClient.invalidateQueries({
        queryKey: serverId === undefined ? socialKeys.dm(channelId) : communityKeys.server(serverId),
      })
    const unsubscribe = realtime.subscribe(channelId, {
      onSubscribed: (head) => stream.subscribed(head),
      onEvent: (event) => stream.receive(event),
      onResync: resync,
      onUnsubscribed: accessChanged,
      onError: (code) => {
        if (code === 'channel_not_found') accessChanged()
      },
    })

    let pollTimer: ReturnType<typeof setTimeout>
    const pollHead = async () => {
      try {
        const { data } = await api.GET('/api/v1/channels/{channelId}/head', { params: { path: { channelId } } })
        if (data && BigInt(data.head) > BigInt(stream.position)) await stream.catchUp(data.head)
      } catch {
        // Transient; the next poll or the reconnect will catch up.
      }
      pollTimer = setTimeout(() => void pollHead(), headPollDelay())
    }
    pollTimer = setTimeout(() => void pollHead(), headPollDelay())

    return () => {
      clearTimeout(pollTimer)
      unsubscribe()
      stream.stop()
    }
  }, [channelId, serverId, snapshotHead, myUserId, queryClient, realtime])
}
