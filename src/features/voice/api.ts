import { queryOptions, useQuery } from '@tanstack/react-query'
import { api, type Schemas } from '@/shared/api/client'

export type VoiceJoin = Schemas['VoiceJoin']
export type VoiceChannelState = Schemas['VoiceState']

export const voiceKeys = {
  states: (serverId: string) => ['servers', serverId, 'voice-states'] as const,
}

/** Who sits in each voice channel; polled while the server is open (LiveKit is the source of truth). */
export const voiceStatesQuery = (serverId: string) =>
  queryOptions({
    queryKey: voiceKeys.states(serverId),
    queryFn: async () =>
      (await api.GET('/api/v1/servers/{serverId}/voice-states', { params: { path: { serverId } } })).data ?? [],
    refetchInterval: 15_000,
  })

export const useVoiceStates = (serverId: string, enabled: boolean) =>
  useQuery({ ...voiceStatesQuery(serverId), enabled })

export async function fetchVoiceToken(channelId: string): Promise<VoiceJoin> {
  return (await api.POST('/api/v1/channels/{channelId}/voice/token', { params: { path: { channelId } } })).data!
}
