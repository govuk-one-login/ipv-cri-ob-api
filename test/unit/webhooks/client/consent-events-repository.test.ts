import type { DynamoDBDocumentClient } from '@aws-sdk/lib-dynamodb'
import type { ConsentEventEntity } from '@src/webhooks/model/database/consent-event-entity'

import { ConditionalCheckFailedException } from '@aws-sdk/client-dynamodb'
import { createConsentEventsRepository } from '@src/webhooks/client/consent-events-repository'
import { ConsentEventType } from '@src/webhooks/model/consent-event'
import { ConsentMilestones } from '@src/webhooks/model/consent-milestone'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const TABLE_NAME = 'consent-events-table'

const buildConsentEventEntity = (
  overrides: Partial<ConsentEventEntity> = {}
): ConsentEventEntity => ({
  consentId: 'consent-123',
  eventId: 'event-123',
  eventTimestamp: '2026-11-30T16:02:22.605Z',
  eventType: ConsentEventType.CONSENT,
  eventValue: 'Authorized',
  recordId: 'consent-123',
  recordKey: 'Consent#consent-123',
  ttl: 1_800_000_000,
  ...overrides
})

const mockSendCommand = vi.fn()
const client = { send: mockSendCommand } as unknown as DynamoDBDocumentClient
const repository = createConsentEventsRepository({ tableName: TABLE_NAME }, client)

beforeEach(() => {
  vi.clearAllMocks()
  mockSendCommand.mockResolvedValue({})
})

describe('consent-events-repository', () => {
  describe('updateConsentMilestone', () => {
    it('adds the milestone to the consent and keeps the first ttl', async () => {
      mockSendCommand.mockResolvedValueOnce({
        Attributes: {
          consentId: 'consent-123',
          milestones: new Set([ConsentMilestones.CONSENT_AUTHORISED]),
          recordKey: 'Milestones',
          ttl: 1_800_000_000
        }
      })

      await repository.updateConsentMilestone({
        consentId: 'consent-123',
        milestone: ConsentMilestones.CONSENT_AUTHORISED,
        ttl: 1_800_000_000
      })

      expect(mockSendCommand).toHaveBeenCalledWith(
        expect.objectContaining({
          input: {
            ExpressionAttributeNames: { '#ttl': 'ttl' },
            ExpressionAttributeValues: {
              ':milestone': new Set([ConsentMilestones.CONSENT_AUTHORISED]),
              ':ttl': 1_800_000_000
            },
            Key: { consentId: 'consent-123', recordKey: 'Milestones' },
            ReturnValues: 'ALL_NEW',
            TableName: TABLE_NAME,
            UpdateExpression: 'ADD milestones :milestone SET #ttl = if_not_exists(#ttl, :ttl)'
          }
        })
      )
    })

    it('returns every milestone reached by the consent', async () => {
      const milestones = new Set([
        ConsentMilestones.ACCOUNT_CREATED,
        ConsentMilestones.CONSENT_AUTHORISED
      ])
      mockSendCommand.mockResolvedValueOnce({
        Attributes: {
          consentId: 'consent-123',
          milestones,
          recordKey: 'Milestones',
          ttl: 1_800_000_000
        }
      })

      await expect(
        repository.updateConsentMilestone({
          consentId: 'consent-123',
          milestone: ConsentMilestones.CONSENT_AUTHORISED,
          ttl: 1_800_000_000
        })
      ).resolves.toEqual(milestones)
    })

    it('propagates update failures', async () => {
      mockSendCommand.mockRejectedValueOnce(new Error('DynamoDB unavailable'))

      await expect(
        repository.updateConsentMilestone({
          consentId: 'consent-123',
          milestone: ConsentMilestones.CONSENT_AUTHORISED,
          ttl: 1_800_000_000
        })
      ).rejects.toThrow('DynamoDB unavailable')
    })
  })

  describe('putConsentEventIfNewer', () => {
    it('writes the entity only if no newer event is stored', async () => {
      const entity = buildConsentEventEntity()

      await repository.putConsentEventIfNewer(entity)

      expect(mockSendCommand).toHaveBeenCalledWith(
        expect.objectContaining({
          input: {
            ConditionExpression:
              'attribute_not_exists(consentId) OR eventTimestamp < :eventTimestamp',
            ExpressionAttributeValues: { ':eventTimestamp': '2026-11-30T16:02:22.605Z' },
            Item: entity,
            TableName: TABLE_NAME
          }
        })
      )
    })

    it('returns true when the entity is written', async () => {
      await expect(repository.putConsentEventIfNewer(buildConsentEventEntity())).resolves.toBe(true)
    })

    it('returns false when a newer event is already stored', async () => {
      mockSendCommand.mockRejectedValueOnce(
        new ConditionalCheckFailedException({
          $metadata: {},
          message: 'The conditional request failed'
        })
      )

      await expect(repository.putConsentEventIfNewer(buildConsentEventEntity())).resolves.toBe(
        false
      )
    })

    it('propagates other write failures', async () => {
      mockSendCommand.mockRejectedValueOnce(new Error('DynamoDB unavailable'))

      await expect(repository.putConsentEventIfNewer(buildConsentEventEntity())).rejects.toThrow(
        'DynamoDB unavailable'
      )
    })
  })
})
