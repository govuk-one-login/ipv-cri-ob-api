import type { IdentityVerificationService } from '@src/identity-verification/service/identity-verification-service'
import type { Context, SQSEvent, SQSRecord } from 'aws-lambda'

import { handler } from '@src/identity-verification/handler/identity-verifier'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const { middlewareOrder } = await vi.hoisted(
  () => import('@test-fixtures/middy/handler-middleware')
)

const { identityVerificationService } = vi.hoisted(() => ({
  identityVerificationService: vi.fn<IdentityVerificationService>()
}))

vi.mock(import('@govuk-one-login/cri-token-rotator/dynamodb'), () => ({
  createDynamoTokenRepository: () => ({ getToken: vi.fn(), putToken: vi.fn() })
}))

vi.mock(import('@src/identity-verification/service/identity-verification-service'), () => ({
  createIdentityVerificationService: () => identityVerificationService
}))

const buildEvent = (): SQSEvent => ({
  Records: [{ body: '{}', messageId: 'message-1' } as SQSRecord]
})

const buildContext = () => ({ functionName: 'identity-verifier' }) as Context

describe('identity verifier handler', () => {
  beforeEach(() => {
    identityVerificationService.mockReset()
    identityVerificationService.mockResolvedValue([])
  })

  afterEach(() => {
    vi.clearAllMocks()
  })

  it('registers the middleware chain in order', () => {
    expect(middlewareOrder).toEqual([
      'latencyRecorder',
      'resultRecorder',
      'injectLambdaContext',
      'logMetrics'
    ])
  })

  it('returns no failures when every record is processed', async () => {
    const result = await handler(buildEvent(), buildContext())

    expect(result).toEqual({ batchItemFailures: [] })
  })

  it('returns the records that failed', async () => {
    identityVerificationService.mockResolvedValue([{ itemIdentifier: 'message-1' }])

    const result = await handler(buildEvent(), buildContext())

    expect(result).toEqual({ batchItemFailures: [{ itemIdentifier: 'message-1' }] })
  })
})
