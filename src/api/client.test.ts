import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError, apiClient, setAuthToken } from './client'

function jsonResponse(body: unknown, init: ResponseInit = {}) {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
    ...init,
  })
}

describe('apiClient', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn())
  })

  afterEach(() => {
    setAuthToken(null)
    vi.unstubAllGlobals()
  })

  it('attaches the bearer token from setAuthToken to every request', async () => {
    setAuthToken('token-123')
    vi.mocked(fetch).mockResolvedValue(jsonResponse([]))

    await apiClient.listWorkloads()

    const [, init] = vi.mocked(fetch).mock.calls[0]
    const headers = new Headers(init?.headers)
    expect(headers.get('Authorization')).toBe('Bearer token-123')
  })

  it('sends no Authorization header when there is no token (SE.2 — never fabricate auth)', async () => {
    vi.mocked(fetch).mockResolvedValue(jsonResponse([]))

    await apiClient.listWorkloads()

    const [, init] = vi.mocked(fetch).mock.calls[0]
    const headers = new Headers(init?.headers)
    expect(headers.has('Authorization')).toBe(false)
  })

  it('sends CreateWorkloadRequest as a JSON body to POST /api/workloads', async () => {
    vi.mocked(fetch).mockResolvedValue(
      jsonResponse({ workload: {}, executionPlan: {} }),
    )

    await apiClient.createWorkload({
      name: 'n',
      dockerImage: 'img',
      workloadType: 'ai-training',
      vCpu: 1,
      ramMb: 512,
      deadlineUtc: '2026-09-20T12:00:00Z',
    })

    const [url, init] = vi.mocked(fetch).mock.calls[0]
    expect(url).toContain('/api/workloads')
    expect(init?.method).toBe('POST')
    expect(JSON.parse(init?.body as string)).toMatchObject({ dockerImage: 'img' })
  })

  it('throws an ApiError with parsed ProblemDetails on a 400 response (invalid deadline / missing dockerImage)', async () => {
    vi.mocked(fetch).mockResolvedValue(
      jsonResponse(
        { title: 'Bad Request', detail: 'dockerImage is required', status: 400 },
        { status: 400 },
      ),
    )

    expect.assertions(3)
    try {
      await apiClient.createWorkload({} as never)
    } catch (error) {
      expect(error).toBeInstanceOf(ApiError)
      expect((error as ApiError).status).toBe(400)
      expect((error as ApiError).problem?.detail).toBe('dockerImage is required')
    }
  })

  it('uses the per-field validation messages of a 400 ValidationProblem, not its generic title', async () => {
    vi.mocked(fetch).mockResolvedValue(
      jsonResponse(
        {
          title: 'One or more validation errors occurred.',
          status: 400,
          errors: { dockerImage: ['dockerImage must be one of your own images (under "alice-example.com/").'] },
        },
        { status: 400 },
      ),
    )

    await expect(apiClient.createWorkload({} as never)).rejects.toThrow(
      'dockerImage must be one of your own images (under "alice-example.com/").',
    )
  })

  it('falls back to a status-derived message when an error response body is not JSON', async () => {
    vi.mocked(fetch).mockResolvedValue(
      new Response('not json', { status: 500, headers: { 'Content-Type': 'text/plain' } }),
    )

    expect.assertions(2)
    try {
      await apiClient.listWorkloads()
    } catch (error) {
      expect(error).toBeInstanceOf(ApiError)
      expect((error as ApiError).message).toBe('Request failed with status 500')
    }
  })

  it('returns undefined for a 204 No Content response (e.g. DELETE whitelist entry)', async () => {
    vi.mocked(fetch).mockResolvedValue(new Response(null, { status: 204 }))

    const result = await apiClient.removeWhitelistedEmail('user@example.com')

    expect(result).toBeUndefined()
    const [url] = vi.mocked(fetch).mock.calls[0]
    expect(url).toContain('/api/admin/whitelist/user%40example.com')
  })

  it('does not set a Content-Type header for a request with no body (GET)', async () => {
    vi.mocked(fetch).mockResolvedValue(jsonResponse({ id: 'me' }))

    await apiClient.getMe()

    const [, init] = vi.mocked(fetch).mock.calls[0]
    const headers = new Headers(init?.headers)
    expect(headers.has('Content-Type')).toBe(false)
  })

  it('exposes GET endpoints for workload/plan/admin/whitelist/registry reads', async () => {
    vi.mocked(fetch).mockImplementation(() => Promise.resolve(jsonResponse({})))

    await apiClient.getWorkload('w1')
    expect(vi.mocked(fetch).mock.calls[0][0]).toContain('/api/workloads/w1')

    await apiClient.getExecutionPlan('w1')
    expect(vi.mocked(fetch).mock.calls[1][0]).toContain('/api/workloads/w1/execution-plan')

    await apiClient.getAdminExecutionEnvironment()
    expect(vi.mocked(fetch).mock.calls[2][0]).toContain('/api/admin/execution-environment')

    await apiClient.listWhitelistedEmails()
    expect(vi.mocked(fetch).mock.calls[3][0]).toContain('/api/admin/whitelist')

    await apiClient.listRegistryImages()
    expect(vi.mocked(fetch).mock.calls[4][0]).toContain('/api/registry/images')

    await apiClient.listExecutionPlans('w1')
    expect(vi.mocked(fetch).mock.calls[5][0]).toContain('/api/workloads/w1/execution-plans')
  })

  it('rotates the registry credentials via POST /api/registry/credentials', async () => {
    vi.mocked(fetch).mockResolvedValue(jsonResponse({ registryUrl: 'http://localhost:5000', username: 'u', password: 'p' }))

    await apiClient.rotateRegistryCredentials()

    const [url, init] = vi.mocked(fetch).mock.calls[0]
    expect(url).toContain('/api/registry/credentials')
    expect(init?.method).toBe('POST')
  })

  it('starts a workload via POST /api/workloads/{id}/start', async () => {
    vi.mocked(fetch).mockResolvedValue(jsonResponse({ id: 'w1' }))

    await apiClient.startWorkload('w1')

    const [url, init] = vi.mocked(fetch).mock.calls[0]
    expect(url).toContain('/api/workloads/w1/start')
    expect(init?.method).toBe('POST')
  })

  it('cancels a workload via POST /api/workloads/{id}/cancel', async () => {
    vi.mocked(fetch).mockResolvedValue(jsonResponse({ id: 'w1' }))

    await apiClient.cancelWorkload('w1')

    const [url, init] = vi.mocked(fetch).mock.calls[0]
    expect(url).toContain('/api/workloads/w1/cancel')
    expect(init?.method).toBe('POST')
  })

  it('sends addWhitelistedEmail as a JSON POST body', async () => {
    vi.mocked(fetch).mockResolvedValue(jsonResponse({}))

    await apiClient.addWhitelistedEmail('new@example.com')

    const [url, init] = vi.mocked(fetch).mock.calls[0]
    expect(url).toContain('/api/admin/whitelist')
    expect(init?.method).toBe('POST')
    expect(JSON.parse(init?.body as string)).toEqual({ email: 'new@example.com' })
  })
})
