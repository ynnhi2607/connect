import { useEffect, useMemo } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useMatch } from 'react-router'
import { membersQuery, useServers } from '@/features/community/api'
import { notificationKeys } from '@/features/notifications/api'
import { useRealtime } from '@/shared/realtime/context'
import { socialKeys, useDms, useRelationships } from './api'

/** The server caps each watch list. */
const MAX_WATCHED = 200

/**
 * Keeps lists and badges fresh: the server pushes "refetch" hints and channel activity over the shared
 * socket, and after every (re)connect we refetch anyway because anything sent while offline is lost.
 * Mounted once by the signed-in app shell.
 */
export function useUserHints() {
  const realtime = useRealtime()
  const queryClient = useQueryClient()

  useEffect(() => {
    const invalidate = (queryKey: readonly string[]) => void queryClient.invalidateQueries({ queryKey })
    const refetch = (topic: string) => {
      if (topic === 'relationships') invalidate(socialKeys.relationships)
      if (topic === 'dms') {
        invalidate(socialKeys.dms)
        invalidate(notificationKeys.unread)
      }
      if (topic === 'unread') invalidate(notificationKeys.unread)
      if (topic === 'notifications') {
        invalidate(notificationKeys.notifications)
        invalidate(notificationKeys.unread)
      }
    }
    // Activity can arrive in bursts (a busy channel); one refetch per short window is enough.
    let activityTimer: ReturnType<typeof setTimeout> | undefined
    const offActivity = realtime.onActivity(() => {
      clearTimeout(activityTimer)
      activityTimer = setTimeout(() => invalidate(notificationKeys.unread), 400)
    })
    const offHint = realtime.onHint(refetch)
    const offStatus = realtime.onStatus((status) => {
      if (status === 'open') ['relationships', 'dms', 'notifications'].forEach(refetch)
    })
    return () => {
      clearTimeout(activityTimer)
      offActivity()
      offHint()
      offStatus()
    }
  }, [realtime, queryClient])
}

/**
 * Tells the server what this tab shows: every server in the rail (for unread activity) and the people
 * on screen (friends, conversation partners, members of the open server) for presence.
 */
export function useRealtimeWatch() {
  const realtime = useRealtime()
  const servers = useServers()
  const relationships = useRelationships()
  const dms = useDms()
  const serverId = useMatch('/app/servers/:serverId/*')?.params.serverId
  const isMember = Boolean(serverId && servers.data?.some((server) => server.id === serverId))
  const members = useQuery({ ...membersQuery(serverId ?? ''), enabled: isMember })

  const serverIds = useMemo(() => (servers.data ?? []).map((server) => server.id).sort(), [servers.data])
  const userIds = useMemo(() => {
    const ids = new Set<string>()
    relationships.data?.filter((r) => r.type === 'FRIEND').forEach((r) => ids.add(r.user.id))
    dms.data?.forEach((dm) => dm.participants.forEach((person) => ids.add(person.id)))
    members.data?.forEach((member) => ids.add(member.userId))
    return [...ids].sort().slice(0, MAX_WATCHED)
  }, [relationships.data, dms.data, members.data])

  const key = `${serverIds.join(',')}|${userIds.join(',')}`
  useEffect(() => {
    realtime.watch({ servers: serverIds.slice(0, MAX_WATCHED), users: userIds })
    // The key captures both lists; re-sending only when they really change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, realtime])
}
