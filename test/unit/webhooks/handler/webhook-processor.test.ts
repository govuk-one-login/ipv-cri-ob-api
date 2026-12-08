import type { WebhookProcessingService } from '@src/webhooks/service/webhook-processing-service'
import type { Context, SQSEvent, SQSRecord } from 'aws-lambda'

import { handler } from '@src/webhooks/handler/webhook-processor'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const { middlewareOrder } = await vi.hoisted(
  () => import('@test-fixtures/middy/handler-middleware')
)

const { webhookProcessingService } = vi.hoisted(() => ({
  webhookProcessingService: vi.fn<WebhookProcessingService>()
}))

vi.mock(import('@aws-sdk/client-sqs'), () => ({
  SQSClient: vi.fn()
}))

vi.mock(import('@src/identity-verification/client/identity-verification-queue'), () => ({
  createIdentityVerificationQueue: () => ({ publishIdentityVerificationRequest: vi.fn() })
}))

vi.mock(import('@src/webhooks/client/consent-events-repository'), () => ({
  createConsentEventsRepository: () => ({
    putConsentEventIfNewer: vi.fn(),
    updateConsentMilestone: vi.fn()
  })
}))

vi.mock(import('@src/webhooks/service/webhook-processing-service'), () => ({
  createWebhookProcessingService: () => webhookProcessingService
}))

const buildEvent = (): SQSEvent => ({
  Records: [{ body: '{}', messageId: 'message-1' } as SQSRecord]
})

const buildContext = () => ({ functionName: 'webhook-processor' }) as Context

describe('webhook processor handler', () => {
  beforeEach(() => {
    webhookProcessingService.mockReset()
    webhookProcessingService.mockResolvedValue([])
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
    webhookProcessingService.mockResolvedValue([{ itemIdentifier: 'message-1' }])

    const result = await handler(buildEvent(), buildContext())

    expect(result).toEqual({ batchItemFailures: [{ itemIdentifier: 'message-1' }] })
  })

  it('throws when the service throws so the whole batch is retried', async () => {
    webhookProcessingService.mockRejectedValue(new Error('crumbs'))

    await expect(handler(buildEvent(), buildContext())).rejects.toThrow('crumbs')
  })
})
