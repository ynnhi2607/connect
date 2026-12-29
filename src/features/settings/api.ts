import { useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from '@/shared/api/client'
import { sessionQuery } from '@/features/auth/api'

/** Stores a link intent in the session, then hands the browser to the provider. */
export function useLinkIdentity() {
  return useMutation({
    mutationFn: async (provider: string) =>
      (await api.POST('/api/v1/me/identities/{provider}/link', { params: { path: { provider } } })).data!,
    onSuccess: ({ authorizationUrl }) => window.location.assign(authorizationUrl),
  })
}

export function useUnlinkIdentity() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (provider: string) => {
      await api.DELETE('/api/v1/me/identities/{provider}', { params: { path: { provider } } })
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: sessionQuery.queryKey }),
  })
}

export function useChangeDisplayName() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (displayName: string) =>
      (await api.PUT('/api/v1/me/display-name', { body: { displayName } })).data!,
    onSuccess: (profile) => {
      queryClient.setQueryData(sessionQuery.queryKey, profile)
      // Names are shown in member lists, friends and messages: refetch them with the new name.
      return queryClient.invalidateQueries({ predicate: (query) => query.queryKey[0] !== 'session' })
    },
  })
}

export function useChangeAvatar() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (image: Blob) =>
      (await api.PUT('/api/v1/me/avatar', {
        // The raw image is the body; openapi-fetch would otherwise JSON-encode it.
        body: image as unknown as string,
        bodySerializer: (body) => body as unknown as BodyInit,
        headers: { 'Content-Type': image.type },
      })).data!,
    onSuccess: (profile) => queryClient.setQueryData(sessionQuery.queryKey, profile),
  })
}

export function useRemoveAvatar() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async () => (await api.DELETE('/api/v1/me/avatar')).data!,
    onSuccess: (profile) => queryClient.setQueryData(sessionQuery.queryKey, profile),
  })
}

export function useChangeUsername() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (username: string) => (await api.PUT('/api/v1/me/username', { body: { username } })).data!,
    onSuccess: (profile) => queryClient.setQueryData(sessionQuery.queryKey, profile),
  })
}
