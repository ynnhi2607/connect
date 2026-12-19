import { queryOptions, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api, type Schemas } from '@/shared/api/client'

export type UnreadView = Schemas['UnreadView']
export type NotificationView = Schemas['NotificationView']
export type NotificationPage = Schemas['NotificationPage']

export const notificationKeys = {
  unread: ['unread'] as const,
  notifications: ['notifications'] as const,
}

export const unreadQuery = queryOptions({
  queryKey: notificationKeys.unread,
  queryFn: async () => (await api.GET('/api/v1/me/unread')).data ?? [],
})

export const notificationsQuery = queryOptions({
  queryKey: notificationKeys.notifications,
  queryFn: async () => (await api.GET('/api/v1/me/notifications', { params: { query: { limit: 30 } } })).data!,
})

export type UnreadSummary = {
  byChannel: Map<string, UnreadView>
  /** Per server: whether any channel is unread, and the total of unread mentions. */
  byServer: Map<string, { unread: boolean; mentions: number }>
  /** Unread messages across direct messages (every DM message counts, like a mention). */
  directUnread: number
}

export function summarize(entries: UnreadView[]): UnreadSummary {
  const byChannel = new Map<string, UnreadView>()
  const byServer = new Map<string, { unread: boolean; mentions: number }>()
  let directUnread = 0
  for (const entry of entries) {
    byChannel.set(entry.channelId, entry)
    if (entry.serverId) {
      const current = byServer.get(entry.serverId) ?? { unread: false, mentions: 0 }
      byServer.set(entry.serverId, {
        unread: current.unread || entry.unreadCount > 0,
        mentions: current.mentions + entry.mentionCount,
      })
    } else {
      directUnread += entry.unreadCount
    }
  }
  return { byChannel, byServer, directUnread }
}

export const useUnread = () => useQuery({ ...unreadQuery, select: summarize })
export const useNotifications = (enabled = true) => useQuery({ ...notificationsQuery, enabled })

/** Badge text: counts above 99 read "99+". */
export const badgeCount = (count: number) => (count > 99 ? '99+' : String(count))

/**
 * Moves the read position. The channel disappears from the unread list right away; the server keeps
 * the position monotonic, so overlapping or late requests are harmless.
 */
export function useMarkRead() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ channelId, seq }: { channelId: string; seq: string }) =>
      (await api.PUT('/api/v1/channels/{channelId}/read-state', {
        params: { path: { channelId } },
        body: { lastReadSeq: seq },
      })).data!,
    onMutate: ({ channelId }) => {
      queryClient.setQueryData<UnreadView[]>(notificationKeys.unread,
        (current) => current?.filter((entry) => entry.channelId !== channelId))
    },
  })
}

export function useMarkAllNotificationsRead() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async () => {
      await api.POST('/api/v1/me/notifications/read')
    },
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: notificationKeys.notifications }),
        queryClient.invalidateQueries({ queryKey: notificationKeys.unread }),
      ]),
  })
}
