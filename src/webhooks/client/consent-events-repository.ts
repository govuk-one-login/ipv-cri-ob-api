import type { ConsentEventEntity } from '@src/webhooks/model/database/consent-event-entity'

import { ConditionalCheckFailedException } from '@aws-sdk/client-dynamodb'
import { type DynamoDBDocumentClient, PutCommand } from '@aws-sdk/lib-dynamodb'

export interface ConsentEventsRepository {
  putConsentEventIfNewer: (entity: ConsentEventEntity) => Promise<boolean>
}

export interface ConsentEventsRepositoryConfig {
  tableName: string
}

export const createConsentEventsRepository = (
  config: ConsentEventsRepositoryConfig,
  client: DynamoDBDocumentClient
): ConsentEventsRepository => ({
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
