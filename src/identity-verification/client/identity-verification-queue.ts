import type { SQSClient } from '@aws-sdk/client-sqs'
import type { IdentityVerificationRequest } from '@src/identity-verification/model/identity-verification-request'

import { SendMessageCommand } from '@aws-sdk/client-sqs'

export interface IdentityVerificationQueue {
  publishIdentityVerificationRequest: (request: IdentityVerificationRequest) => Promise<void>
}

export interface IdentityVerificationQueueConfig {
  queueUrl: string
}

export const createIdentityVerificationQueue = (
  config: IdentityVerificationQueueConfig,
  client: SQSClient
): IdentityVerificationQueue => {
  return {
    publishIdentityVerificationRequest: async (request) => {
      await client.send(
        new SendMessageCommand({
          QueueUrl: config.queueUrl,
          MessageBody: JSON.stringify(request),
          MessageDeduplicationId: request.consentId,
          MessageGroupId: request.consentId
        })
      )
    }
  }
}
