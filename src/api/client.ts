import type { AdminExecutionEnvironmentStatus } from '../types/admin'
import type { CreateWorkloadResponse, ProblemDetails } from '../types/api'
import type { ExecutionPlan } from '../types/executionPlan'
import type { RegistryCredentialDto, RegistryImageDto } from '../types/registry'
import type { UserProfile } from '../types/user'
import type { WhitelistedEmailDto } from '../types/whitelist'
import type { CreateWorkloadRequest, Workload } from '../types/workload'

const API_BASE_URL: string = import.meta.env.VITE_API_BASE_URL ?? ''

let authToken: string | null = null

/** Called by AuthProvider whenever the Keycloak adapter issues/refreshes/clears a token. */
export function setAuthToken(token: string | null): void {
  authToken = token
}

export class ApiError extends Error {
  readonly status: number
  readonly problem: ProblemDetails | null

  constructor(status: number, problem: ProblemDetails | null) {
    super(problem?.detail ?? validationMessages(problem) ?? problem?.title ?? `Request failed with status ${status}`)
    this.name = 'ApiError'
    this.status = status
    this.problem = problem
  }
}

/** ASP.NET Core's 400 ValidationProblem has no `detail`, only a generic title plus per-field
 * `errors` - those messages are what actually tell the user what to fix. */
function validationMessages(problem: ProblemDetails | null): string | undefined {
  const messages = Object.values(problem?.errors ?? {}).flat()
  return messages.length > 0 ? messages.join(' ') : undefined
}

async function parseProblemDetails(response: Response): Promise<ProblemDetails | null> {
  try {
    return (await response.clone().json()) as ProblemDetails
  } catch {
    return null
  }
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers)
  headers.set('Accept', 'application/json')
  if (options.body !== undefined) {
    headers.set('Content-Type', 'application/json')
  }
  if (authToken) {
    headers.set('Authorization', `Bearer ${authToken}`)
  }

  const response = await fetch(`${API_BASE_URL}${path}`, { ...options, headers })

  if (!response.ok) {
    throw new ApiError(response.status, await parseProblemDetails(response))
  }

  if (response.status === 204) {
    return undefined as T
  }

  return (await response.json()) as T
}

export const apiClient = {
  getMe: () => request<UserProfile>('/api/me'),

  listWorkloads: () => request<Workload[]>('/api/workloads'),

  getWorkload: (id: string) => request<Workload>(`/api/workloads/${id}`),

  createWorkload: (body: CreateWorkloadRequest) =>
    request<CreateWorkloadResponse>('/api/workloads', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  getExecutionPlan: (id: string) => request<ExecutionPlan>(`/api/workloads/${id}/execution-plan`),

  /** Every plan, oldest first: original Expected, a revised Expected if it overran, Actual once done. */
  listExecutionPlans: (id: string) => request<ExecutionPlan[]>(`/api/workloads/${id}/execution-plans`),

  startWorkload: (id: string) =>
    request<Workload>(`/api/workloads/${id}/start`, { method: 'POST' }),

  /** Ends as statusCode "failed" with statusText "Cancelled by user" (no separate cancelled status). */
  cancelWorkload: (id: string) =>
    request<Workload>(`/api/workloads/${id}/cancel`, { method: 'POST' }),

  getAdminExecutionEnvironment: () =>
    request<AdminExecutionEnvironmentStatus>('/api/admin/execution-environment'),

  listWhitelistedEmails: () => request<WhitelistedEmailDto[]>('/api/admin/whitelist'),

  /**
   * contracts.md does not publish a response body shape for this endpoint, only the request body
   * ({ "email": "string" }) - callers should refetch the list afterwards rather than rely on the
   * (untyped) response. Flagged to BackendDeveloper/Architect instead of guessing a DTO.
   */
  addWhitelistedEmail: (email: string) =>
    request<unknown>('/api/admin/whitelist', {
      method: 'POST',
      body: JSON.stringify({ email }),
    }),

  removeWhitelistedEmail: (email: string) =>
    request<void>(`/api/admin/whitelist/${encodeURIComponent(email)}`, { method: 'DELETE' }),

  listRegistryImages: () => request<RegistryImageDto[]>('/api/registry/images'),

  /** KA-04: issues/rotates the caller's own Docker Registry password. The response's `password` is
   * shown exactly once - the caller must not expect to be able to fetch it again afterwards. */
  rotateRegistryCredentials: () =>
    request<RegistryCredentialDto>('/api/registry/credentials', { method: 'POST' }),
}
