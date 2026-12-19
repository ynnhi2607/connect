import { queryOptions } from '@tanstack/react-query'
import { api } from '@/shared/api/client'

/** STUN/TURN for RTCPeerConnection; TURN credentials are short-lived, refetched well before expiry. */
export const iceServersQuery = queryOptions({
  queryKey: ['calls', 'ice-servers'],
  queryFn: async () => (await api.GET('/api/v1/calls/ice-servers')).data!,
  staleTime: 10 * 60_000,
})
