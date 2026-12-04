import type { SQSClient } from '@aws-sdk/client-sqs'

import { SendMessageCommand } from '@aws-sdk/client-sqs'

export interface WebhookQueue {
  publish: (event: string) => Promise<void>
}

export interface WebhookQueueConfig {
  queueUrl: string
}

export const createWebhookQueue = (config: WebhookQueueConfig, client: SQSClient): WebhookQueue => {
  return {
    publish: async (event) => {
      await client.send(
        new SendMessageCommand({
          QueueUrl: config.queueUrl,
          MessageBody: event
        })
      )
    }
  }
}
