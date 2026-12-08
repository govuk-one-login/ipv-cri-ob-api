import type { IdentityScoreEntity } from '@src/identity-verification/model/identity-score-entity'

import { type DynamoDBDocumentClient, GetCommand, PutCommand } from '@aws-sdk/lib-dynamodb'

export interface IdentityScoreRepository {
  getIdentityScoreBySessionId: (sessionId: string) => Promise<IdentityScoreEntity | undefined>
  putIdentityScore: (entity: IdentityScoreEntity) => Promise<void>
}

export interface IdentityScoreRepositoryConfig {
  tableName: string
}

export const createIdentityScoreRepository = (
  config: IdentityScoreRepositoryConfig,
  client: DynamoDBDocumentClient
): IdentityScoreRepository => ({
  putIdentityScore: async (entity) => {
    await client.send(
      new PutCommand({
        Item: entity,
        TableName: config.tableName
      })
    )
  },
  getIdentityScoreBySessionId: async (sessionId) => {
    const { Item } = await client.send(
      new GetCommand({
        ConsistentRead: true,
        Key: { sessionId },
        TableName: config.tableName
      })
    )
    return Item as IdentityScoreEntity | undefined
  }
})
