import { afterEach, describe, expect, it, vi } from 'vitest'
import { API_BASE_URL, ApiError, apiClient, getAuthToken, setAuthToken } from '@/api/client'
import type { CreateWorkloadRequest } from '@/types/workload'

function jsonResponse(body: unknown, init: ResponseInit = {}) {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
    ...init,
  })
}

/** Replaces the global fetch with a mock that answers every request with the given response. */
function mockFetch(response: () => Response) {
  const fetchMock = vi.fn(() => Promise.resolve(response()))
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

function requestOf(fetchMock: ReturnType<typeof mockFetch>) {
  const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit | undefined]
  return { url, init, headers: new Headers(init?.headers) }
}

const WORKLOAD_ID = 'w1'

const validationProblem = {
  title: 'One or more validation errors occurred.',
  status: 400,
  errors: { dockerImage: ['dockerImage must be one of your own images (under "alice-example.com/").'] },
}

describe('apiClient', () => {
  afterEach(() => {
    setAuthToken(null)
    vi.unstubAllGlobals()
  })

  it('returns the token from setAuthToken when asked for the current token', () => {
    // Arrange
    setAuthToken('token-123')

    // Act
    const token = getAuthToken()

    // Assert
    expect(token).toBe('token-123')
  })

  it('attaches the bearer token to every request when setAuthToken has set one', async () => {
    // Arrange
    setAuthToken('token-123')
    const fetchMock = mockFetch(() => jsonResponse([]))

    // Act
    await apiClient.listWorkloads()

    // Assert
    expect(requestOf(fetchMock).headers.get('Authorization')).toBe('Bearer token-123')
  })

  it('sends no Authorization header when there is no token (SE.2 — never fabricate auth)', async () => {
    // Arrange
    const fetchMock = mockFetch(() => jsonResponse([]))

    // Act
    await apiClient.listWorkloads()

    // Assert
    expect(requestOf(fetchMock).headers.has('Authorization')).toBe(false)
  })

  it('sends CreateWorkloadRequest as a JSON body to POST /api/workloads when creating a workload', async () => {
    // Arrange
    const fetchMock = mockFetch(() => jsonResponse({ workload: {}, executionPlan: {} }))

    // Act
    await apiClient.createWorkload({
      name: 'n',
      dockerImage: 'img',
      workloadType: 'ai-training',
      vCpu: 1,
      ramMb: 512,
      deadlineUtc: '2026-09-20T12:00:00Z',
      epochs: 10,
      datasetSizeSamples: 50000,
    })

    // Assert
    const { url, init } = requestOf(fetchMock)
    expect(url).toContain('/api/workloads')
    expect(init?.method).toBe('POST')
    expect(JSON.parse(init?.body as string)).toMatchObject({ dockerImage: 'img' })
  })

  it('throws an ApiError with the parsed ProblemDetails when the response is a 400', async () => {
    // Arrange
    mockFetch(() => jsonResponse({ title: 'Bad Request', detail: 'dockerImage is required', status: 400 }, { status: 400 }))

    // Act
    const request = apiClient.createWorkload({} as never)

    // Assert
    await expect(request).rejects.toBeInstanceOf(ApiError)
    await expect(request).rejects.toMatchObject({ status: 400, problem: { detail: 'dockerImage is required' } })
  })

  it('uses the per-field validation messages, not the generic title, when a 400 is a ValidationProblem', async () => {
    // Arrange
    mockFetch(() => jsonResponse(validationProblem, { status: 400 }))

    // Act
    const request = apiClient.createWorkload({} as never)

    // Assert
    await expect(request).rejects.toThrow(validationProblem.errors.dockerImage[0])
  })

  it("joins the messages when a 400 is keyed by the type parameters' own field names (backlog #32)", async () => {
    // Arrange
    const problem = {
      title: 'One or more validation errors occurred.',
      status: 400,
      errors: {
        frameRate: ['frameRate must be greater than 0.'],
        width: ['width and height must be given together.'],
      },
    }
    mockFetch(() => jsonResponse(problem, { status: 400 }))

    // Act
    const request = apiClient.estimateWorkload({} as never)

    // Assert
    await expect(request).rejects.toThrow('frameRate must be greater than 0. width and height must be given together.')
  })

  it('falls back to a status-derived message when an error response body is not JSON', async () => {
    // Arrange
    mockFetch(() => new Response('not json', { status: 500, headers: { 'Content-Type': 'text/plain' } }))

    // Act
    const request = apiClient.listWorkloads()

    // Assert
    await expect(request).rejects.toBeInstanceOf(ApiError)
    await expect(request).rejects.toThrow('Request failed with status 500')
  })

  it('returns undefined when the response is a 204 No Content (e.g. DELETE whitelist entry)', async () => {
    // Arrange
    const fetchMock = mockFetch(() => new Response(null, { status: 204 }))

    // Act
    const result = await apiClient.removeWhitelistedEmail('user@example.com')

    // Assert
    expect(result).toBeUndefined()
    expect(requestOf(fetchMock).url).toContain('/api/admin/whitelist/user%40example.com')
  })

  it('sends DELETE to the encoded email when dismissing an access request', async () => {
    // Arrange
    const fetchMock = mockFetch(() => new Response(null, { status: 204 }))

    // Act
    await apiClient.dismissAccessRequest('user@example.com')

    // Assert
    const { url, init } = requestOf(fetchMock)
    expect(url).toContain('/api/admin/access-requests/user%40example.com')
    expect(init?.method).toBe('DELETE')
  })

  it('keeps the slash and encodes each segment when sending DELETE to a repository path', async () => {
    // Arrange
    const fetchMock = mockFetch(() => new Response(null, { status: 204 }))

    // Act
    await apiClient.deleteRegistryImage('alice-example.com/my image')

    // Assert
    const { url, init } = requestOf(fetchMock)
    expect(url).toContain('/api/registry/images/alice-example.com/my%20image')
    expect(init?.method).toBe('DELETE')
  })

  it('posts the workload request to the estimate endpoint when estimating', async () => {
    // Arrange
    const fetchMock = mockFetch(() => jsonResponse({}))
    const body: CreateWorkloadRequest = { name: 'n', dockerImage: 'img', workloadType: 'ai-training', vCpu: 1, ramMb: 512, deadlineUtc: '2026-09-20T12:00:00Z', epochs: 10, datasetSizeSamples: 50000 }

    // Act
    await apiClient.estimateWorkload(body)

    // Assert
    const { url, init } = requestOf(fetchMock)
    expect(url).toContain('/api/workloads/estimate')
    expect(init?.method).toBe('POST')
    expect(init?.body).toBe(JSON.stringify(body))
  })

  it('does not set a Content-Type header when the request has no body (GET)', async () => {
    // Arrange
    const fetchMock = mockFetch(() => jsonResponse({ id: 'me' }))

    // Act
    await apiClient.getMe()

    // Assert
    expect(requestOf(fetchMock).headers.has('Content-Type')).toBe(false)
  })

  it.each([
    { name: 'getWorkload', call: () => apiClient.getWorkload('w1'), path: '/api/workloads/w1' },
    { name: 'getExecutionPlan', call: () => apiClient.getExecutionPlan('w1'), path: '/api/workloads/w1/execution-plan' },
    { name: 'listExecutionPlans', call: () => apiClient.listExecutionPlans('w1'), path: '/api/workloads/w1/execution-plans' },
    { name: 'getAdminExecutionEnvironment', call: () => apiClient.getAdminExecutionEnvironment(), path: '/api/admin/execution-environment' },
    { name: 'listWhitelistedEmails', call: () => apiClient.listWhitelistedEmails(), path: '/api/admin/whitelist' },
    { name: 'listAccessRequests', call: () => apiClient.listAccessRequests(), path: '/api/admin/access-requests' },
    { name: 'listRegistryImages', call: () => apiClient.listRegistryImages(), path: '/api/registry/images' },
    { name: 'getWorkloadLimits', call: () => apiClient.getWorkloadLimits(), path: '/api/workloads/limits' },
  ])('reads $path when $name is called', async ({ call, path }) => {
    // Arrange
    const fetchMock = mockFetch(() => jsonResponse({}))

    // Act
    await call()

    // Assert
    expect(requestOf(fetchMock).url).toContain(path)
  })

  it.each([
    {
      name: 'an ai-training',
      query: { workloadType: 'ai-training' as const, vCpu: 1 },
      expected: '/api/workloads/memory-recommendation?workloadType=ai-training&vCpu=1',
    },
    {
      name: 'a video-rendering',
      query: { workloadType: 'video-rendering' as const, vCpu: 2, width: 1280, height: 720 },
      expected: '/api/workloads/memory-recommendation?workloadType=video-rendering&vCpu=2&width=1280&height=720',
    },
  ])('puts the workload in the query string when getMemoryRecommendation asks about $name workload (backlog #24)', async ({ query, expected }) => {
    // Arrange
    const fetchMock = mockFetch(() => jsonResponse({ recommendedRamMb: null, highestPeakMemoryMb: null, comparableRuns: 0 }))

    // Act
    await apiClient.getMemoryRecommendation(query)

    // Assert
    expect(requestOf(fetchMock).url).toBe(`${API_BASE_URL}${expected}`)
  })

  it.each([
    { name: 'rotateRegistryCredentials', call: () => apiClient.rotateRegistryCredentials(), path: '/api/registry/credentials' },
    { name: 'startWorkload', call: () => apiClient.startWorkload('w1'), path: '/api/workloads/w1/start' },
    { name: 'cancelWorkload', call: () => apiClient.cancelWorkload('w1'), path: '/api/workloads/w1/cancel' },
  ])('posts to $path when $name is called', async ({ call, path }) => {
    // Arrange
    const fetchMock = mockFetch(() => jsonResponse({}))

    // Act
    await call()

    // Assert
    const { url, init } = requestOf(fetchMock)
    expect(url).toContain(path)
    expect(init?.method).toBe('POST')
  })

  it('sends the email as a JSON POST body when addWhitelistedEmail is called', async () => {
    // Arrange
    const fetchMock = mockFetch(() => jsonResponse({}))

    // Act
    await apiClient.addWhitelistedEmail('new@example.com')

    // Assert
    const { url, init } = requestOf(fetchMock)
    expect(url).toContain('/api/admin/whitelist')
    expect(init?.method).toBe('POST')
    expect(JSON.parse(init?.body as string)).toEqual({ email: 'new@example.com' })
  })

  it('returns the output endpoint zip as a Blob when downloading the output of a workload (US 4.7)', async () => {
    // Arrange
    const zipContent = 'zip bytes'
    const fetchMock = mockFetch(() => new Response(zipContent, { status: 200, headers: { 'Content-Type': 'application/zip' } }))

    // Act
    const blob = await apiClient.downloadWorkloadOutput(WORKLOAD_ID)

    // Assert
    expect(await blob.text()).toBe(zipContent)
    expect(requestOf(fetchMock).url).toContain(`/api/workloads/${WORKLOAD_ID}/output`)
  })

  it('accepts a zip or problem details when downloading the output of a workload (US 4.7)', async () => {
    // Arrange
    const fetchMock = mockFetch(() => new Response('zip bytes', { status: 200, headers: { 'Content-Type': 'application/zip' } }))

    // Act
    await apiClient.downloadWorkloadOutput(WORKLOAD_ID)

    // Assert
    expect(requestOf(fetchMock).headers.get('Accept')).toBe('application/zip, application/problem+json')
  })

  it('returns the logs endpoint text when fetching the container logs of a workload (US 4.7.3)', async () => {
    // Arrange
    const logLine = 'step 1/2 complete'
    const fetchMock = mockFetch(() => new Response(logLine, { status: 200, headers: { 'Content-Type': 'text/plain' } }))

    // Act
    const logs = await apiClient.getWorkloadLogs(WORKLOAD_ID)

    // Assert
    expect(logs).toBe(logLine)
    expect(requestOf(fetchMock).url).toContain(`/api/workloads/${WORKLOAD_ID}/logs`)
  })

  it('throws the problem detail when the workload has no output yet', async () => {
    // Arrange
    const detail = 'The workload has no output volume yet.'
    mockFetch(() => jsonResponse({ title: 'Not available', detail, status: 404 }, { status: 404 }))

    // Act
    const request = apiClient.downloadWorkloadOutput(WORKLOAD_ID)

    // Assert
    await expect(request).rejects.toThrow(detail)
  })
})
