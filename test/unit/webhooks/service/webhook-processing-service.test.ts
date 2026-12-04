import type { IdentityVerificationQueue } from '@src/identity-verification/client/identity-verification-queue'
import type { ConsentEventsRepository } from '@src/webhooks/client/consent-events-repository'
import type { SQSRecord } from 'aws-lambda'

import { AuditEvents } from '@common/model/audit-events'
import { ConsentEventType } from '@src/webhooks/model/consent-event'
import { type ConsentMilestone, ConsentMilestones } from '@src/webhooks/model/consent-milestone'
import { createWebhookProcessingService } from '@src/webhooks/service/webhook-processing-service'
import { createFakeAuditEventPublisher } from '@test-fixtures/audit/audit-event-publisher'
import {
  AIS_JOURNEY_ACCOUNT_ID,
  AIS_JOURNEY_CONSENT_ID,
  aisJourneyWebhookBodies
} from '@test-fixtures/ecospend/ais-webhook-journey'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const NOW_SECONDS = 690_811_200
const CONSENT_ID = '3b6a555a-05d1-4e9d-9cda-1ca397a59af8'

const buildWebhookBody = (overrides: Record<string, unknown> = {}) =>
  JSON.stringify({
    consent_id: CONSENT_ID,
    event_id: '15f4277a-7333-4889-b72f-123eb8a16189',
    event_timestamp: '2026-11-30T16:04:15.575+00:00',
    event_value: 'Authorized',
    record_id: CONSENT_ID,
    record_type: 'Consent',
    ...overrides
  })

const buildRecord = (messageId: string, body: string): SQSRecord =>
  ({ body, messageId }) as SQSRecord

const buildTestContext = () => {
  const putConsentEventIfNewer = vi
    .fn<ConsentEventsRepository['putConsentEventIfNewer']>()
    .mockResolvedValue(true)
  const audit = createFakeAuditEventPublisher()

  const storedMilestones = new Set<ConsentMilestone>()
  const updateConsentMilestone = vi
    .fn<ConsentEventsRepository['updateConsentMilestone']>()
    .mockImplementation(async ({ milestone }) => new Set(storedMilestones.add(milestone)))
  const publishIdentityVerificationRequest = vi
    .fn<IdentityVerificationQueue['publishIdentityVerificationRequest']>()
    .mockResolvedValue()

  const webhookProcessingService = createWebhookProcessingService({
    auditEventPublisher: audit.publisher,
    consentEventsRepository: { putConsentEventIfNewer, updateConsentMilestone },
    identityVerificationQueue: { publishIdentityVerificationRequest }
  })
  return {
    audit,
    webhookProcessingService,
    updateConsentMilestone,
    publishIdentityVerificationRequest,
    putConsentEventIfNewer,
    storedMilestones
  }
}

beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(NOW_SECONDS * 1000)
})

afterEach(() => {
  vi.useRealTimers()
})

describe('createWebhookProcessingService', () => {
  it('stores a known webhook as a consent event', async () => {
    const { webhookProcessingService, putConsentEventIfNewer } = buildTestContext()

    const result = await webhookProcessingService([buildRecord('message-1', buildWebhookBody())])

    expect(result).toEqual([])
    expect(putConsentEventIfNewer).toHaveBeenCalledWith({
      consentId: CONSENT_ID,
      eventId: '15f4277a-7333-4889-b72f-123eb8a16189',
      eventTimestamp: '2026-11-30T16:04:15.575Z',
      eventType: ConsentEventType.CONSENT,
      eventValue: 'Authorized',
      recordId: CONSENT_ID,
      recordKey: `Consent#${CONSENT_ID}`,
      ttl: NOW_SECONDS + 3 * 24 * 60 * 60
    })
  })

  it('keys account records by event type and account', async () => {
    const { webhookProcessingService, putConsentEventIfNewer } = buildTestContext()

    await webhookProcessingService([
      buildRecord(
        'message-1',
        buildWebhookBody({
          event_value: 'Processed',
          record_id: 'account-123',
          record_type: 'AccountTransaction'
        })
      )
    ])

    expect(putConsentEventIfNewer).toHaveBeenCalledWith(
      expect.objectContaining({
        eventType: ConsentEventType.ACCOUNT_CATEGORISATION,
        recordKey: 'AccountCategorisation#account-123'
      })
    )
  })

  it('stores every webhook from an AIS journey against its consent', async () => {
    const { webhookProcessingService, putConsentEventIfNewer } = buildTestContext()

    const result = await webhookProcessingService(
      aisJourneyWebhookBodies.map((body, index) => buildRecord(`message-${index}`, body))
    )

    expect(result).toEqual([])
    expect(putConsentEventIfNewer).toHaveBeenCalledTimes(8)
    for (const [recordKey, eventValue, eventTimestamp] of [
      [`Consent#${AIS_JOURNEY_CONSENT_ID}`, 'Authorized', '2026-11-30T17:10:17.547Z'],
      [`Account#${AIS_JOURNEY_ACCOUNT_ID}`, 'Created', '2026-11-30T17:10:19.109Z'],
      [`ConsentCategorisation#${AIS_JOURNEY_CONSENT_ID}`, 'Processed', '2026-11-30T17:10:19.373Z'],
      [`ScheduledPayments#${AIS_JOURNEY_ACCOUNT_ID}`, 'Created', '2026-11-30T17:10:19.430Z'],
      [`AccountTransactions#${AIS_JOURNEY_ACCOUNT_ID}`, 'Created', '2026-11-30T17:10:19.566Z'],
      [`AccountCategorisation#${AIS_JOURNEY_ACCOUNT_ID}`, 'Processed', '2026-11-30T17:10:19.696Z'],
      [`StandingOrders#${AIS_JOURNEY_ACCOUNT_ID}`, 'Failed', '2026-11-30T17:10:19.898Z'],
      [`DirectDebits#${AIS_JOURNEY_ACCOUNT_ID}`, 'Created', '2026-11-30T17:10:22.095Z']
    ]) {
      expect(putConsentEventIfNewer).toHaveBeenCalledWith(
        expect.objectContaining({
          consentId: AIS_JOURNEY_CONSENT_ID,
          eventTimestamp,
          eventValue,
          recordKey
        })
      )
    }
  })

  it('queues an AIS journey consent for identity verification once', async () => {
    const { webhookProcessingService, publishIdentityVerificationRequest } = buildTestContext()

    const result = await webhookProcessingService(
      aisJourneyWebhookBodies.map((body, index) => buildRecord(`message-${index}`, body))
    )

    expect(result).toEqual([])
    expect(publishIdentityVerificationRequest).toHaveBeenCalledExactlyOnceWith({
      consentId: AIS_JOURNEY_CONSENT_ID
    })
  })

  it('records the milestone for the consent', async () => {
    const { webhookProcessingService, updateConsentMilestone } = buildTestContext()

    await webhookProcessingService([buildRecord('message-1', buildWebhookBody())])

    expect(updateConsentMilestone).toHaveBeenCalledWith({
      consentId: CONSENT_ID,
      milestone: ConsentMilestones.CONSENT_AUTHORISED,
      ttl: NOW_SECONDS + 3 * 24 * 60 * 60
    })
  })

  it('does not queue a consent that has only been authorised', async () => {
    const { webhookProcessingService, publishIdentityVerificationRequest } = buildTestContext()

    await webhookProcessingService([buildRecord('message-1', buildWebhookBody())])

    expect(publishIdentityVerificationRequest).not.toHaveBeenCalled()
  })

  it('does not queue a consent that only has an account', async () => {
    const { webhookProcessingService, publishIdentityVerificationRequest } = buildTestContext()

    await webhookProcessingService([
      buildRecord(
        'message-1',
        buildWebhookBody({
          event_value: 'Created',
          record_id: 'account-123',
          record_type: 'Account'
        })
      )
    ])

    expect(publishIdentityVerificationRequest).not.toHaveBeenCalled()
  })

  it('queues the consent when the final milestone arrives', async () => {
    const { webhookProcessingService, publishIdentityVerificationRequest, storedMilestones } =
      buildTestContext()
    storedMilestones.add(ConsentMilestones.ACCOUNT_CREATED)

    await webhookProcessingService([buildRecord('message-1', buildWebhookBody())])

    expect(publishIdentityVerificationRequest).toHaveBeenCalledExactlyOnceWith({
      consentId: CONSENT_ID
    })
  })

  it('queues the consent on a retry whose event was already stored', async () => {
    const {
      webhookProcessingService,
      publishIdentityVerificationRequest,
      putConsentEventIfNewer,
      storedMilestones
    } = buildTestContext()
    putConsentEventIfNewer.mockResolvedValue(false)
    storedMilestones.add(ConsentMilestones.ACCOUNT_CREATED)
    storedMilestones.add(ConsentMilestones.CONSENT_AUTHORISED)

    await webhookProcessingService([buildRecord('message-1', buildWebhookBody())])

    expect(publishIdentityVerificationRequest).toHaveBeenCalledExactlyOnceWith({
      consentId: CONSENT_ID
    })
  })

  it('does not record a milestone for other consent events', async () => {
    const { webhookProcessingService, updateConsentMilestone } = buildTestContext()

    await webhookProcessingService([
      buildRecord('message-1', buildWebhookBody({ event_value: 'Revoked' }))
    ])

    expect(updateConsentMilestone).not.toHaveBeenCalled()
  })

  it('fails a webhook whose milestone cannot be recorded', async () => {
    const { webhookProcessingService, updateConsentMilestone } = buildTestContext()
    updateConsentMilestone.mockRejectedValue(new Error('DynamoDB unavailable'))

    const result = await webhookProcessingService([buildRecord('message-1', buildWebhookBody())])

    expect(result).toEqual([{ itemIdentifier: 'message-1' }])
  })

  it('fails a webhook whose consent cannot be queued', async () => {
    const { webhookProcessingService, publishIdentityVerificationRequest, storedMilestones } =
      buildTestContext()
    storedMilestones.add(ConsentMilestones.ACCOUNT_CREATED)
    publishIdentityVerificationRequest.mockRejectedValue(new Error('SQS unavailable'))

    const result = await webhookProcessingService([buildRecord('message-1', buildWebhookBody())])

    expect(result).toEqual([{ itemIdentifier: 'message-1' }])
  })

  it('publishes a webhook received audit event when a consent event is stored', async () => {
    const { audit, webhookProcessingService } = buildTestContext()

    await webhookProcessingService([buildRecord('message-1', buildWebhookBody())])

    expect(audit.events).toEqual([{ name: AuditEvents.WEBHOOK_RECEIVED }])
  })

  it('fails a webhook whose audit event cannot be published', async () => {
    const { audit, webhookProcessingService } = buildTestContext()
    audit.publisher.publishWebhookReceived.mockRejectedValue(new Error('SQS unavailable'))

    const result = await webhookProcessingService([buildRecord('message-1', buildWebhookBody())])

    expect(result).toEqual([{ itemIdentifier: 'message-1' }])
  })

  it('succeeds without publishing when a newer event is already stored', async () => {
    const { audit, webhookProcessingService, putConsentEventIfNewer } = buildTestContext()
    putConsentEventIfNewer.mockResolvedValue(false)

    const result = await webhookProcessingService([buildRecord('message-1', buildWebhookBody())])

    expect(result).toEqual([])
    expect(audit.events).toEqual([])
  })

  it('succeeds without storing or publishing an unknown webhook', async () => {
    const { audit, webhookProcessingService, putConsentEventIfNewer } = buildTestContext()

    const result = await webhookProcessingService([
      buildRecord('message-1', buildWebhookBody({ record_type: 'PaylinkPayment' }))
    ])

    expect(result).toEqual([])
    expect(putConsentEventIfNewer).not.toHaveBeenCalled()
    expect(audit.events).toEqual([])
  })

  it('fails a malformed webhook', async () => {
    const { webhookProcessingService, putConsentEventIfNewer } = buildTestContext()

    const result = await webhookProcessingService([
      buildRecord('message-1', buildWebhookBody({ consent_id: undefined }))
    ])

    expect(result).toEqual([{ itemIdentifier: 'message-1' }])
    expect(putConsentEventIfNewer).not.toHaveBeenCalled()
  })

  it('fails a webhook that cannot be stored', async () => {
    const { webhookProcessingService, putConsentEventIfNewer } = buildTestContext()
    putConsentEventIfNewer.mockRejectedValue(new Error('DynamoDB unavailable'))

    const result = await webhookProcessingService([buildRecord('message-1', buildWebhookBody())])

    expect(result).toEqual([{ itemIdentifier: 'message-1' }])
  })

  it('fails only the records that fail in a batch', async () => {
    const { webhookProcessingService } = buildTestContext()

    const result = await webhookProcessingService([
      buildRecord('message-1', buildWebhookBody()),
      buildRecord('message-2', 'not json'),
      buildRecord('message-3', buildWebhookBody({ record_type: 'PaylinkPayment' })),
      buildRecord('message-4', buildWebhookBody({ event_timestamp: 'yesterday' }))
    ])

    expect(result).toEqual([{ itemIdentifier: 'message-2' }, { itemIdentifier: 'message-4' }])
  })
})
