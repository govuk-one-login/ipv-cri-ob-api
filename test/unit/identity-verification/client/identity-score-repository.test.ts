import type { DynamoDBClient } from '@aws-sdk/client-dynamodb'
import type { IdentityScoreEntity } from '@src/identity-verification/model/identity-score-entity'

import { createIdentityScoreRepository } from '@src/identity-verification/client/identity-score-repository'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const TABLE_NAME = 'identity-score-table'

const identityScore: IdentityScoreEntity = {
  consentId: 'consent-123',
  identityVerificationStatus: 'Match',
  personalDetailsScore: 9,
  sessionId: 'session-123',
  ttl: 690_818_400
}

const mockSendCommand = vi.fn()
const client = { send: mockSendCommand } as unknown as DynamoDBClient
const repository = createIdentityScoreRepository({ tableName: TABLE_NAME }, client)

beforeEach(() => {
  vi.clearAllMocks()
  mockSendCommand.mockResolvedValue({})
})

describe('identity-score-repository', () => {
  describe('putIdentityScore', () => {
    it('writes the identity score', async () => {
      await repository.putIdentityScore(identityScore)

      expect(mockSendCommand).toHaveBeenCalledWith(
        expect.objectContaining({
          input: {
            Item: identityScore,
            TableName: TABLE_NAME
          }
        })
      )
    })

    it('propagates write failures', async () => {
      mockSendCommand.mockRejectedValueOnce(new Error('DynamoDB unavailable'))

      await expect(repository.putIdentityScore(identityScore)).rejects.toThrow(
        'DynamoDB unavailable'
      )
    })
  })

  describe('getIdentityScoreBySessionId', () => {
    it('reads the identity score by primary key', async () => {
      await repository.getIdentityScoreBySessionId('session-123')

      expect(mockSendCommand).toHaveBeenCalledWith(
        expect.objectContaining({
          input: {
            ConsistentRead: true,
            Key: { sessionId: 'session-123' },
            TableName: TABLE_NAME
          }
        })
      )
    })

    it('returns an identity score', async () => {
      mockSendCommand.mockResolvedValueOnce({ Item: identityScore })

      await expect(repository.getIdentityScoreBySessionId('session-123')).resolves.toEqual(
        identityScore
      )
    })

    it('returns undefined when no identity score exists', async () => {
      mockSendCommand.mockResolvedValueOnce({})

      await expect(repository.getIdentityScoreBySessionId('session-123')).resolves.toBeUndefined()
    })
  })
})
