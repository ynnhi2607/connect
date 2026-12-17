import { createContext, useContext, useSyncExternalStore } from 'react'
import type { ConnectionStatus, RealtimeClient } from './RealtimeClient'

export const RealtimeContext = createContext<RealtimeClient | null>(null)

export function useRealtime(): RealtimeClient {
  const client = useContext(RealtimeContext)
  if (!client) throw new Error('useRealtime must be used inside <RealtimeProvider>')
  return client
}

export function useConnectionStatus(): ConnectionStatus {
  const client = useRealtime()
  return useSyncExternalStore(
    (onChange) => client.onStatus(onChange),
    () => client.getStatus(),
  )
}
