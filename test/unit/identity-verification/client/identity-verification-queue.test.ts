import { SendMessageCommand, type SQSClient } from '@aws-sdk/client-sqs'
import { createIdentityVerificationQueue } from '@src/identity-verification/client/identity-verification-queue'
import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('@aws-sdk/client-sqs', () => ({
  SQSClient: vi.fn(),
  SendMessageCommand: vi.fn()
}))

const mockedSendMessageCommand = vi.mocked(SendMessageCommand)

const QUEUE_URL = 'test-queue-url.fifo'
const CONSENT_ID = 'consent-123'

const mockClient = { send: vi.fn() }

const queue = createIdentityVerificationQueue(
  { queueUrl: QUEUE_URL },
  mockClient as unknown as SQSClient
)

beforeEach(() => {
  mockClient.send.mockReset()
  mockedSendMessageCommand.mockClear()
})

describe('identity-verification-queue', () => {
  describe('publishIdentityVerificationRequest', () => {
    it('sends the request grouped and deduplicated by consent', async () => {
      await queue.publishIdentityVerificationRequest({ consentId: CONSENT_ID })

      expect(mockedSendMessageCommand).toHaveBeenCalledWith({
        QueueUrl: QUEUE_URL,
        MessageBody: '{"consentId":"consent-123"}',
        MessageDeduplicationId: CONSENT_ID,
        MessageGroupId: CONSENT_ID
      })
    })

    it('propagates SQS client errors', async () => {
      mockClient.send.mockRejectedValue(new Error('SQS unavailable'))

      await expect(
        queue.publishIdentityVerificationRequest({ consentId: CONSENT_ID })
      ).rejects.toThrow('SQS unavailable')
    })
  })
})
