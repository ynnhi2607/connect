import { type ReactNode, useEffect, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { sessionQuery } from '@/features/auth/api'
import { RealtimeClient } from './RealtimeClient'
import { RealtimeContext } from './context'

/** One realtime client per app (per test render), closed on unmount. */
export function RealtimeProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient()
  const [client] = useState(
    () => new RealtimeClient({
      // 4001: the session ended elsewhere (logout, expiry). Re-read it so route guards react.
      onSessionEnded: () => void queryClient.invalidateQueries({ queryKey: sessionQuery.queryKey }),
    }),
  )
  useEffect(() => () => client.close(), [client])
  return <RealtimeContext.Provider value={client}>{children}</RealtimeContext.Provider>
}
