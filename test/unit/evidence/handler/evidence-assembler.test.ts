import type { EvidenceAssemblyService } from '@src/evidence/service/evidence-assembly-service'
import type { APIGatewayProxyEvent, Context } from 'aws-lambda'

import { BadRequestError } from '@common/error/bad-request-error'
import { handler } from '@src/evidence/handler/evidence-assembler'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const { middlewareOrder } = await vi.hoisted(
  () => import('@test-fixtures/middy/handler-middleware')
)

const { evidenceAssemblyService } = vi.hoisted(() => ({
  evidenceAssemblyService: vi.fn<EvidenceAssemblyService>()
}))

vi.mock('@common/client/session-repository', () => ({
  createSessionRepository: () => ({ findByAccessToken: vi.fn(), findBySessionId: vi.fn() })
}))

vi.mock('@src/consents/client/consents-repository', () => ({
  createConsentsRepository: () => ({
    getConsentByConsentId: vi.fn(),
    getConsentBySessionId: vi.fn(),
    putConsent: vi.fn()
  })
}))

vi.mock('@src/identity-verification/client/identity-score-repository', () => ({
  createIdentityScoreRepository: () => ({
    getIdentityScoreBySessionId: vi.fn(),
    putIdentityScore: vi.fn()
  })
}))

vi.mock('@src/evidence/service/evidence-assembly-service', () => ({
  createEvidenceAssemblyService: () => evidenceAssemblyService
}))

const buildEvent = (overrides: Partial<APIGatewayProxyEvent> = {}): APIGatewayProxyEvent =>
  ({
    headers: { 'session-id': 'session-123' },
    ...overrides
  }) as APIGatewayProxyEvent

const buildContext = (): Context => ({ functionName: 'evidence-assembler-test' }) as Context

describe('evidence-assembler handler', () => {
  beforeEach(() => {
    evidenceAssemblyService.mockReset()
  })

  afterEach(() => {
    vi.clearAllMocks()
  })

  it('registers the middleware chain in order', () => {
    expect(middlewareOrder).toEqual([
      'latencyRecorder',
      'resultRecorder',
      'injectLambdaContext',
      'logMetrics',
      'httpHeaderNormalizer',
      'errorResponder'
    ])
  })

  it('returns 200 with an empty body when the evidence is ready', async () => {
    evidenceAssemblyService.mockResolvedValue({ ready: true })

    const result = await handler(buildEvent(), buildContext())

    expect(result.statusCode).toBe(200)
    expect(result.body).toBe('')
  })

  it('returns 202 with Retry-After when the evidence is not ready', async () => {
    evidenceAssemblyService.mockResolvedValue({ ready: false })

    const result = await handler(buildEvent(), buildContext())

    expect(result.statusCode).toBe(202)
    expect(result.headers?.['Retry-After']).toBe('2')
    expect(result.body).toBe('')
  })

  it('returns 401 when the session-id header is missing', async () => {
    const result = await handler(buildEvent({ headers: {} }), buildContext())

    expect(result.statusCode).toBe(401)
  })

  it('returns 400 when the session has no consent', async () => {
    evidenceAssemblyService.mockRejectedValue(new BadRequestError('No consent found for session'))

    const result = await handler(buildEvent(), buildContext())

    expect(result.statusCode).toBe(400)
  })

  it('returns 500 when the service throws an unexpected error', async () => {
    evidenceAssemblyService.mockRejectedValue(new Error('crumbs'))

    const result = await handler(buildEvent(), buildContext())

    expect(result.statusCode).toBe(500)
  })
})
