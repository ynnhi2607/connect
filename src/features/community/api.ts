import { queryOptions, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api, type Schemas } from '@/shared/api/client'

export type ServerSummary = Schemas['ServerSummary']
export type ServerDetail = Schemas['ServerDetail']
export type ChannelView = Schemas['ChannelView']
export type MemberView = Schemas['MemberView']
export type ServerRole = MemberView['role']
export type InviteView = Schemas['InviteView']
export type CreatedInvite = Schemas['CreatedInvite']

/** Query keys in one place so mutations invalidate exactly what they change. */
export const communityKeys = {
  servers: ['servers'] as const,
  server: (serverId: string) => ['servers', serverId] as const,
  members: (serverId: string) => ['servers', serverId, 'members'] as const,
  invites: (serverId: string) => ['servers', serverId, 'invites'] as const,
  invitePreview: (token: string) => ['invites', token] as const,
}

export const serversQuery = queryOptions({
  queryKey: communityKeys.servers,
  queryFn: async () => (await api.GET('/api/v1/servers')).data ?? [],
})

export const serverQuery = (serverId: string) =>
  queryOptions({
    queryKey: communityKeys.server(serverId),
    queryFn: async () =>
      (await api.GET('/api/v1/servers/{serverId}', { params: { path: { serverId } } })).data!,
  })

export const membersQuery = (serverId: string) =>
  queryOptions({
    queryKey: communityKeys.members(serverId),
    queryFn: async () =>
      (await api.GET('/api/v1/servers/{serverId}/members', { params: { path: { serverId } } })).data ?? [],
  })

export const invitesQuery = (serverId: string) =>
  queryOptions({
    queryKey: communityKeys.invites(serverId),
    queryFn: async () =>
      (await api.GET('/api/v1/servers/{serverId}/invites', { params: { path: { serverId } } })).data ?? [],
  })

export const invitePreviewQuery = (token: string) =>
  queryOptions({
    queryKey: communityKeys.invitePreview(token),
    queryFn: async () => (await api.GET('/api/v1/invites/{token}', { params: { path: { token } } })).data!,
    retry: false,
  })

export const useServers = () => useQuery(serversQuery)
export const useServer = (serverId: string) => useQuery(serverQuery(serverId))
export const useMembers = (serverId: string) => useQuery(membersQuery(serverId))

export function useCreateServer() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (name: string) => (await api.POST('/api/v1/servers', { body: { name } })).data!,
    onSuccess: (server) => {
      queryClient.setQueryData(communityKeys.server(server.id), server)
      return queryClient.invalidateQueries({ queryKey: communityKeys.servers, exact: true })
    },
  })
}

export function useCreateChannel(serverId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ name, kind }: { name: string; kind: 'TEXT' | 'VOICE' }) =>
      (await api.POST('/api/v1/servers/{serverId}/channels', { params: { path: { serverId } }, body: { name, kind } }))
        .data!,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: communityKeys.server(serverId), exact: true }),
  })
}

export function useDeleteChannel(serverId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (channelId: string) => {
      await api.DELETE('/api/v1/channels/{channelId}', { params: { path: { channelId } } })
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: communityKeys.server(serverId), exact: true }),
  })
}

export function useCreateInvite(serverId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (body: { expiresInHours: number; maxUses: number }) =>
      (await api.POST('/api/v1/servers/{serverId}/invites', { params: { path: { serverId } }, body })).data!,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: communityKeys.invites(serverId) }),
  })
}

/**
 * Invites a friend straight from the server: opens (or reuses) the direct conversation and posts the
 * invite link there, where it shows as a join card. Joining stays the friend's choice.
 */
export function useSendInvite() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ userId, text }: { userId: string; text: string }) => {
      const dm = (await api.POST('/api/v1/dms', { body: { userId } })).data!
      await api.POST('/api/v1/channels/{channelId}/messages', {
        params: { path: { channelId: dm.id }, header: { 'Idempotency-Key': crypto.randomUUID() } },
        body: { body: text },
      })
      return dm
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['dms'], exact: true }),
  })
}

export function useRevokeInvite(serverId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (inviteId: string) => {
      await api.DELETE('/api/v1/servers/{serverId}/invites/{inviteId}', {
        params: { path: { serverId, inviteId } },
      })
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: communityKeys.invites(serverId) }),
  })
}

export function useJoinInvite() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (token: string) =>
      (await api.POST('/api/v1/invites/{token}/join', { params: { path: { token } } })).data!,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: communityKeys.servers, exact: true }),
  })
}

/** Leaving and deleting both remove the server from the caller's list. */
function useDropServer(request: (serverId: string) => Promise<unknown>) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: request,
    onSuccess: (_, serverId) => {
      queryClient.removeQueries({ queryKey: communityKeys.server(serverId) })
      return queryClient.invalidateQueries({ queryKey: communityKeys.servers, exact: true })
    },
  })
}

export const useLeaveServer = () =>
  useDropServer((serverId) => api.DELETE('/api/v1/me/servers/{serverId}', { params: { path: { serverId } } }))

export const useDeleteServer = () =>
  useDropServer((serverId) => api.DELETE('/api/v1/servers/{serverId}', { params: { path: { serverId } } }))

export function useChangeRole(serverId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ userId, role }: { userId: string; role: 'MODERATOR' | 'MEMBER' }) =>
      (
        await api.PATCH('/api/v1/servers/{serverId}/members/{userId}', {
          params: { path: { serverId, userId } },
          body: { role },
        })
      ).data!,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: communityKeys.members(serverId) }),
  })
}

export function useRemoveMember(serverId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (userId: string) => {
      await api.DELETE('/api/v1/servers/{serverId}/members/{userId}', { params: { path: { serverId, userId } } })
    },
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: communityKeys.members(serverId) }),
        queryClient.invalidateQueries({ queryKey: communityKeys.server(serverId), exact: true }),
      ]),
  })
}

export const canModerate = (role: ServerRole) => role === 'OWNER' || role === 'MODERATOR'

const RANK: Record<ServerRole, number> = { OWNER: 0, MODERATOR: 1, MEMBER: 2 }
export const outranks = (actor: ServerRole, target: ServerRole) => RANK[actor] < RANK[target]
