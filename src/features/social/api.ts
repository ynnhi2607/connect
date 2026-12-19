import { queryOptions, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api, type Schemas } from '@/shared/api/client'

export type RelationshipView = Schemas['RelationshipView']
export type RelationshipType = RelationshipView['type']
export type UserSummary = Schemas['UserSummary']
export type DirectChannelView = Schemas['DirectChannelView']

export const socialKeys = {
  relationships: ['relationships'] as const,
  dms: ['dms'] as const,
  dm: (channelId: string) => ['dms', channelId] as const,
}

export const relationshipsQuery = queryOptions({
  queryKey: socialKeys.relationships,
  queryFn: async () => (await api.GET('/api/v1/relationships')).data ?? [],
})

export const dmsQuery = queryOptions({
  queryKey: socialKeys.dms,
  queryFn: async () => (await api.GET('/api/v1/dms')).data ?? [],
})

export const dmQuery = (channelId: string) =>
  queryOptions({
    queryKey: socialKeys.dm(channelId),
    queryFn: async () => (await api.GET('/api/v1/dms/{channelId}', { params: { path: { channelId } } })).data!,
  })

export const useRelationships = () => useQuery(relationshipsQuery)
export const useDms = () => useQuery(dmsQuery)
export const useDm = (channelId: string) => useQuery(dmQuery(channelId))

/** Conversation title: the group name, or the other people in it. */
export function conversationName(dm: DirectChannelView, myId: string | undefined): string {
  if (dm.name) return dm.name
  const others = dm.participants.filter((person) => person.id !== myId)
  return others.length ? others.map((person) => person.displayName).join(', ') : 'Just you'
}

function useInvalidating<TVariables, TResult>(
  mutationFn: (variables: TVariables) => Promise<TResult>,
  keys: readonly (readonly string[])[],
) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn,
    onSuccess: () => Promise.all(keys.map((queryKey) => queryClient.invalidateQueries({ queryKey }))),
  })
}

export const useSendFriendRequest = () =>
  useInvalidating(
    async (username: string) => (await api.POST('/api/v1/relationships', { body: { username } })).data!,
    [socialKeys.relationships],
  )

/** FRIEND sends a request or accepts theirs; BLOCKED blocks. */
export const useSetRelationship = () =>
  useInvalidating(
    async ({ userId, type }: { userId: string; type: 'FRIEND' | 'BLOCKED' }) =>
      (await api.PUT('/api/v1/relationships/{userId}', { params: { path: { userId } }, body: { type } })).data!,
    [socialKeys.relationships],
  )

/** Unfriend, cancel, decline or unblock. */
export const useRemoveRelationship = () =>
  useInvalidating(async (userId: string) => {
    await api.DELETE('/api/v1/relationships/{userId}', { params: { path: { userId } } })
  }, [socialKeys.relationships])

export function useOpenDm() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (userId: string) => (await api.POST('/api/v1/dms', { body: { userId } })).data!,
    onSuccess: (dm) => {
      queryClient.setQueryData(socialKeys.dm(dm.id), dm)
      return queryClient.invalidateQueries({ queryKey: socialKeys.dms, exact: true })
    },
  })
}

export function useCreateGroup() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (body: { userIds: string[]; name?: string }) =>
      (await api.POST('/api/v1/dms/groups', { body })).data!,
    onSuccess: (dm) => {
      queryClient.setQueryData(socialKeys.dm(dm.id), dm)
      return queryClient.invalidateQueries({ queryKey: socialKeys.dms, exact: true })
    },
  })
}

export const useAddParticipant = (channelId: string) =>
  useInvalidating(
    async (userId: string) =>
      (await api.PUT('/api/v1/dms/{channelId}/participants/{userId}', { params: { path: { channelId, userId } } }))
        .data!,
    [socialKeys.dms],
  )

/** Leave (your own id) or, as the owner, remove someone. */
export function useRemoveParticipant(channelId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (userId: string) => {
      await api.DELETE('/api/v1/dms/{channelId}/participants/{userId}', { params: { path: { channelId, userId } } })
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: socialKeys.dms }),
  })
}
