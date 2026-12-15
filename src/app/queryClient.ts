import { QueryClient } from '@tanstack/react-query'
import { isApiError } from '@/shared/api/problem'

export function createQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        // Client errors (401, 403, 404, 409…) will not fix themselves; only retry transient failures.
        retry: (failureCount, error) => !(isApiError(error) && error.status < 500) && failureCount < 2,
      },
      mutations: {
        retry: false,
      },
    },
  })
}
