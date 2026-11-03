import type { AccessRequestDto } from '../types/accessRequest'
import type { AdminExecutionEnvironmentStatus } from '../types/admin'
import type { CreateWorkloadResponse, ProblemDetails } from '../types/api'
import type { ExecutionPlan } from '../types/executionPlan'
import type { RegistryCredentialDto, RegistryImageDto } from '../types/registry'
import type { UserProfile } from '../types/user'
import type { WhitelistedEmailDto } from '../types/whitelist'
import type {
  CreateWorkloadRequest,
  MemoryRecommendation,
  MemoryRecommendationQuery,
  Workload,
  WorkloadLimits,
} from '../types/workload'

export const API_BASE_URL: string = import.meta.env.VITE_API_BASE_URL ?? ''

let authToken: string | null = null

/** Called by AuthProvider whenever the Keycloak adapter issues/refreshes/clears a token. */
export function setAuthToken(token: string | null): void {
  authToken = token
}

/** The current token, for callers that authenticate outside this module (the workload updates hub). */
export function getAuthToken(): string | null {
  return authToken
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

/** Per-field messages from an ASP.NET Core 400 ValidationProblem, which has no `detail`. */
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

/** Sends an authenticated request and throws ApiError for a non-2xx response. */
async function send(path: string, accept: string, options: RequestInit = {}): Promise<Response> {
  const headers = new Headers(options.headers)
  // Problem details come back as JSON whatever the requested type.
  headers.set('Accept', `${accept}, application/problem+json`)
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

  return response
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const response = await send(path, 'application/json', options)

  if (response.status === 204) {
    return undefined as T
  }

  return (await response.json()) as T
}

export const apiClient = {
  getMe: () => request<UserProfile>('/api/me'),

  listWorkloads: () => request<Workload[]>('/api/workloads'),

  getWorkload: (id: string) => request<Workload>(`/api/workloads/${id}`),

  /** The vCPU and RAM a workload may ask for, which depend on the deployment. */
  getWorkloadLimits: () => request<WorkloadLimits>('/api/workloads/limits'),

  /** What comparable completed runs used, for the create form's RAM warning. */
  getMemoryRecommendation: ({ workloadType, vCpu, width, height }: MemoryRecommendationQuery) => {
    const params = new URLSearchParams({ workloadType, vCpu: String(vCpu) })
    if (width !== undefined && height !== undefined) {
      params.set('width', String(width))
      params.set('height', String(height))
    }
    return request<MemoryRecommendation>(`/api/workloads/memory-recommendation?${params.toString()}`)
  },

  /** The plan the workload would get; nothing is saved (POST /api/workloads/estimate). */
  estimateWorkload: (body: CreateWorkloadRequest) =>
    request<ExecutionPlan>('/api/workloads/estimate', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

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

  /** US 4.2: a zip of the files the workload wrote to its output volume. */
  downloadWorkloadOutput: async (id: string): Promise<Blob> =>
    (await send(`/api/workloads/${id}/output`, 'application/zip')).blob(),

  /** US 4.2.3: the container's stdout/stderr, never part of the output zip. */
  getWorkloadLogs: async (id: string): Promise<string> =>
    (await send(`/api/workloads/${id}/logs`, 'text/plain')).text(),

  getAdminExecutionEnvironment: () =>
    request<AdminExecutionEnvironmentStatus>('/api/admin/execution-environment'),

  listWhitelistedEmails: () => request<WhitelistedEmailDto[]>('/api/admin/whitelist'),

  /** The response body is not specified in contracts.md; callers refetch the list afterwards. */
  addWhitelistedEmail: (email: string) =>
    request<unknown>('/api/admin/whitelist', {
      method: 'POST',
      body: JSON.stringify({ email }),
    }),

  removeWhitelistedEmail: (email: string) =>
    request<void>(`/api/admin/whitelist/${encodeURIComponent(email)}`, { method: 'DELETE' }),

  /** Signed-in users whose email isn't whitelisted, oldest first. */
  listAccessRequests: () => request<AccessRequestDto[]>('/api/admin/access-requests'),

  dismissAccessRequest: (email: string) =>
    request<void>(`/api/admin/access-requests/${encodeURIComponent(email)}`, { method: 'DELETE' }),

  listRegistryImages: () => request<RegistryImageDto[]>('/api/registry/images'),

  /** Deletes every tag of the repository. Its `/` stays a path separator; each segment is encoded. */
  deleteRegistryImage: (repository: string) =>
    request<void>(`/api/registry/images/${repository.split('/').map(encodeURIComponent).join('/')}`, {
      method: 'DELETE',
    }),

  /** KA-04: issues/rotates the caller's Docker Registry password. It can't be fetched again. */
  rotateRegistryCredentials: () =>
    request<RegistryCredentialDto>('/api/registry/credentials', { method: 'POST' }),
}
