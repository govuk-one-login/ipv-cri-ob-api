import type { SQSBatchResponse, SQSEvent } from 'aws-lambda'

import { dynamoDBDocumentClient } from '@common/client/dynamodb-client'
import { sqsClient } from '@common/client/sqs-client'
import { latencyRecorder, resultRecorder } from '@common/handler/middleware/recorders'
import { createAuditEventPublisher } from '@common/service/audit-event-publisher'
import { requireEnv } from '@common/util/env'
import { injectLambdaContext, logger } from '@govuk-one-login/cri-logger'
import { logMetrics, metrics } from '@govuk-one-login/cri-metrics'
import { createIdentityVerificationQueue } from '@src/identity-verification/client/identity-verification-queue'
import { createConsentEventsRepository } from '@src/webhooks/client/consent-events-repository'
import { createWebhookProcessingService } from '@src/webhooks/service/webhook-processing-service'

import middy from '@middy/core'

const auditEventPublisher = createAuditEventPublisher({
  componentId: requireEnv('AUDIT_COMPONENT_ID'),
  queueUrl: requireEnv('AUDIT_QUEUE_URL')
})

const consentEventsRepository = createConsentEventsRepository(
  { tableName: requireEnv('CONSENT_EVENTS_DB_TABLE_NAME') },
  dynamoDBDocumentClient
)

const identityVerificationQueue = createIdentityVerificationQueue(
  { queueUrl: requireEnv('IDENTITY_VERIFICATION_QUEUE_URL') },
  sqsClient
)

const webhookProcessingService = createWebhookProcessingService({
  auditEventPublisher,
  consentEventsRepository,
  identityVerificationQueue
})

const lambdaHandler = async (event: SQSEvent): Promise<SQSBatchResponse> => {
  logger.info('Lambda invoked')
  const batchItemFailures = await webhookProcessingService(event.Records)
  return { batchItemFailures }
}

export const handler = middy<SQSEvent, SQSBatchResponse>()
  .use(latencyRecorder()) // latencyRecorder is first
  .use(resultRecorder())
  .use(injectLambdaContext(logger, { resetKeys: true }))
  .use(logMetrics(metrics, { captureColdStartMetric: true }))
  .handler(lambdaHandler)
