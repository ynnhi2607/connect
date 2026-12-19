import { useEffect } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useRealtime } from '@/shared/realtime/context'
import { socialKeys } from './api'

/**
 * Keeps the friends and conversation lists fresh: the server pushes "refetch" hints over the shared
 * socket, and after every (re)connect we refetch anyway because hints sent while offline are lost.
 * Mounted once by the signed-in app shell.
 */
export function useUserHints() {
  const realtime = useRealtime()
  const queryClient = useQueryClient()

  useEffect(() => {
    const refetch = (topic: string) => {
      if (topic === 'relationships') void queryClient.invalidateQueries({ queryKey: socialKeys.relationships })
      if (topic === 'dms') void queryClient.invalidateQueries({ queryKey: socialKeys.dms })
    }
    const offHint = realtime.onHint(refetch)
    const offStatus = realtime.onStatus((status) => {
      if (status === 'open') {
        refetch('relationships')
        refetch('dms')
      }
    })
    return () => {
      offHint()
      offStatus()
    }
  }, [realtime, queryClient])
}
