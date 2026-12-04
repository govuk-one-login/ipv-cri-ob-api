import type { ConsentEntity } from '@src/consents/model/database/consent-entity'

import {
  type DynamoDBDocumentClient,
  GetCommand,
  PutCommand,
  QueryCommand
} from '@aws-sdk/lib-dynamodb'

export interface ConsentsRepository {
  getConsentByConsentId: (consentId: string) => Promise<ConsentEntity | undefined>
  getConsentBySessionId: (sessionId: string) => Promise<ConsentEntity | undefined>
  putConsent: (entity: ConsentEntity) => Promise<void>
}

export interface ConsentsRepositoryConfig {
  tableName: string
}

// see ConsentsTable in deploy/template.yaml
const CONSENT_ID_INDEX = 'consent-id-index'

export const createConsentsRepository = (
  config: ConsentsRepositoryConfig,
  client: DynamoDBDocumentClient
): ConsentsRepository => ({
  getConsentBySessionId: async (sessionId) => {
    const { Item } = await client.send(
      new GetCommand({
        ConsistentRead: true,
        Key: { sessionId },
        TableName: config.tableName
      })
    )
    return Item as ConsentEntity | undefined
  },
  getConsentByConsentId: async (consentId) => {
    const { Items } = await client.send(
      new QueryCommand({
        ExpressionAttributeValues: { ':consentId': consentId },
        IndexName: CONSENT_ID_INDEX,
        KeyConditionExpression: 'consentId = :consentId',
        TableName: config.tableName
      })
    )
    return Items?.[0] as ConsentEntity | undefined
  },
  putConsent: async (entity) => {
    await client.send(
      new PutCommand({
        Item: entity,
        TableName: config.tableName
      })
    )
  }
})
