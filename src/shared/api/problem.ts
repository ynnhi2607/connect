/** RFC 9457 problem details as returned by the backend for every error. */
export type ProblemDetail = {
  type?: string
  title?: string
  status?: number
  detail?: string
  instance?: string
  code?: string
  requestId?: string
  errors?: { field: string; message: string }[]
}

export class ApiError extends Error {
  readonly status: number
  readonly code: string
  readonly requestId?: string
  readonly fieldErrors: Record<string, string>

  constructor(status: number, problem: ProblemDetail) {
    super(problem.detail ?? problem.title ?? `Request failed with status ${status}`)
    this.name = 'ApiError'
    this.status = status
    this.code = problem.code ?? (status >= 500 ? 'internal_error' : 'request_failed')
    this.requestId = problem.requestId
    this.fieldErrors = Object.fromEntries((problem.errors ?? []).map((error) => [error.field, error.message]))
  }
}

export async function toApiError(response: Response): Promise<ApiError> {
  let problem: ProblemDetail = {}
  try {
    problem = (await response.clone().json()) as ProblemDetail
  } catch {
    // Non-JSON error (e.g. a proxy page); keep the status only.
  }
  return new ApiError(response.status, {
    ...problem,
    requestId: problem.requestId ?? response.headers.get('X-Request-Id') ?? undefined,
  })
}

export function isApiError(error: unknown, status?: number): error is ApiError {
  return error instanceof ApiError && (status === undefined || error.status === status)
}
