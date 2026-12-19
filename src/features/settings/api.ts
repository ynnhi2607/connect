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

export function useChangeUsername() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (username: string) => (await api.PUT('/api/v1/me/username', { body: { username } })).data!,
    onSuccess: (profile) => queryClient.setQueryData(sessionQuery.queryKey, profile),
  })
}
