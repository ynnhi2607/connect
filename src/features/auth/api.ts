import { queryOptions, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api, logout, type Schemas } from '@/shared/api/client'
import { isApiError } from '@/shared/api/problem'

export type UserProfile = Schemas['UserProfile']
export type LoginInput = Schemas['LoginRequest']
export type RegisterInput = Schemas['RegisterRequest']

/** The signed-in user, or null when the session cookie is missing or expired. */
export const sessionQuery = queryOptions({
  queryKey: ['session'],
  queryFn: async (): Promise<UserProfile | null> => {
    try {
      const { data } = await api.GET('/api/v1/me')
      return data ?? null
    } catch (error) {
      if (isApiError(error, 401)) return null
      throw error
    }
  },
  staleTime: 5 * 60_000,
})

export const providersQuery = queryOptions({
  queryKey: ['auth', 'providers'],
  queryFn: async () => (await api.GET('/api/v1/auth/providers')).data ?? [],
  staleTime: Infinity,
})

export function useSession() {
  return useQuery(sessionQuery)
}

export function useProviders() {
  return useQuery(providersQuery)
}

export function useLogin() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (body: LoginInput) => (await api.POST('/api/v1/auth/login', { body })).data!,
    onSuccess: (profile) => queryClient.setQueryData(sessionQuery.queryKey, profile),
  })
}

export function useRegister() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (body: RegisterInput) => (await api.POST('/api/v1/auth/register', { body })).data!,
    onSuccess: (profile) => queryClient.setQueryData(sessionQuery.queryKey, profile),
  })
}

export function useLogout() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: logout,
    onSuccess: () => {
      // Drop every cached resource of the previous user, then mark the session as anonymous.
      queryClient.clear()
      queryClient.setQueryData(sessionQuery.queryKey, null)
    },
  })
}
