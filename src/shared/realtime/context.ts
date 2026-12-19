import { createContext, useContext, useSyncExternalStore } from 'react'
import type { ConnectionStatus, Presence, RealtimeClient } from './RealtimeClient'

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

/** Live presence of one person (undefined until the server told us, e.g. not watched). */
export function usePresence(userId: string | undefined): Presence | undefined {
  const client = useRealtime()
  return useSyncExternalStore(
    (onChange) => client.onPresence(onChange),
    () => (userId ? client.getPresence(userId) : undefined),
  )
}

/** Re-renders on any presence change and returns a lookup, for filtering whole lists. */
export function usePresenceLookup(): (userId: string) => Presence | undefined {
  const client = useRealtime()
  useSyncExternalStore(
    (onChange) => client.onPresence(onChange),
    () => client.getPresenceVersion(),
  )
  return (userId) => client.getPresence(userId)
}
