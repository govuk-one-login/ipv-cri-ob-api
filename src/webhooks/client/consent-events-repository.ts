import type { ConsentMilestone } from '@src/webhooks/model/consent-milestone'
import type { ConsentEventEntity } from '@src/webhooks/model/database/consent-event-entity'
import type {
  ConsentMilestoneEntity,
  ConsentMilestoneUpdate
} from '@src/webhooks/model/database/consent-milestone-entity'

import { ConditionalCheckFailedException, ReturnValue } from '@aws-sdk/client-dynamodb'
import { type DynamoDBDocumentClient, PutCommand, UpdateCommand } from '@aws-sdk/lib-dynamodb'
import { CONSENT_MILESTONES_RECORD_KEY } from '@src/webhooks/model/database/consent-milestone-entity'

export interface ConsentEventsRepository {
  putConsentEventIfNewer: (entity: ConsentEventEntity) => Promise<boolean>
  updateConsentMilestone: (update: ConsentMilestoneUpdate) => Promise<ReadonlySet<ConsentMilestone>>
}

export interface ConsentEventsRepositoryConfig {
  tableName: string
}

export const createConsentEventsRepository = (
  config: ConsentEventsRepositoryConfig,
  client: DynamoDBDocumentClient
): ConsentEventsRepository => ({
  updateConsentMilestone: async (update) => {
    const { Attributes } = await client.send(
      new UpdateCommand({
        ExpressionAttributeNames: { '#ttl': 'ttl' },
        ExpressionAttributeValues: {
          ':milestone': new Set([update.milestone]),
          ':ttl': update.ttl
        },
        Key: { consentId: update.consentId, recordKey: CONSENT_MILESTONES_RECORD_KEY },
        ReturnValues: ReturnValue.ALL_NEW,
        TableName: config.tableName,
        UpdateExpression: 'ADD milestones :milestone SET #ttl = if_not_exists(#ttl, :ttl)'
      })
    )
    return (Attributes as ConsentMilestoneEntity).milestones
  },
  putConsentEventIfNewer: async (entity) => {
    try {
      await client.send(
        new PutCommand({
          ConditionExpression:
            'attribute_not_exists(consentId) OR eventTimestamp < :eventTimestamp',
          ExpressionAttributeValues: { ':eventTimestamp': entity.eventTimestamp },
          Item: entity,
          TableName: config.tableName
        })
      )
      return true
    } catch (error) {
      if (error instanceof ConditionalCheckFailedException) {
        return false
      }
      throw error
    }
  }
})
