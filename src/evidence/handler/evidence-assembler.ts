import type { APIGatewayProxyEvent, APIGatewayProxyResult } from 'aws-lambda'

import { dynamoDBDocumentClient } from '@common/client/dynamodb-client'
import { createSessionRepository } from '@common/client/session-repository'
import { latencyRecorder, resultRecorder } from '@common/handler/middleware/recorders'
import { errorResponder } from '@common/handler/middleware/responders'
import { requireEnv } from '@common/util/env'
import { requireSessionId } from '@common/util/headers'
import { injectLambdaContext, logger } from '@govuk-one-login/cri-logger'
import { logMetrics, metrics } from '@govuk-one-login/cri-metrics'
import { createConsentsRepository } from '@src/consents/client/consents-repository'
import { createEvidenceAssemblyService } from '@src/evidence/service/evidence-assembly-service'
import { createIdentityScoreRepository } from '@src/identity-verification/client/identity-score-repository'

import middy from '@middy/core'
import httpHeaderNormalizer from '@middy/http-header-normalizer'

const sessionRepository = createSessionRepository(
  { tableName: requireEnv('SESSION_DB_TABLE_NAME') },
  dynamoDBDocumentClient
)

const consentsRepository = createConsentsRepository(
  { tableName: requireEnv('CONSENTS_DB_TABLE_NAME') },
  dynamoDBDocumentClient
)

const identityScoreRepository = createIdentityScoreRepository(
  { tableName: requireEnv('IDENTITY_SCORE_DB_TABLE_NAME') },
  dynamoDBDocumentClient
)

const evidenceAssemblyService = createEvidenceAssemblyService({
  consentsRepository,
  identityScoreRepository,
  sessionRepository
})

const lambdaHandler = async (event: APIGatewayProxyEvent): Promise<APIGatewayProxyResult> => {
  logger.info('Lambda invoked')
  const sessionId = requireSessionId(event.headers?.['session-id'])

  const result = await evidenceAssemblyService(sessionId)

  return result.ready
    ? {
        body: '',
        statusCode: 200
      }
    : {
        body: '',
        headers: { 'Retry-After': '2' },
        statusCode: 202
      }
}

export const handler = middy<APIGatewayProxyEvent, APIGatewayProxyResult>()
  .use(latencyRecorder()) // latencyRecorder is first
  .use(resultRecorder())
  .use(injectLambdaContext(logger, { resetKeys: true }))
  .use(logMetrics(metrics, { captureColdStartMetric: true }))
  .use(httpHeaderNormalizer())
  .use(errorResponder()) // errorResponder is last
  .handler(lambdaHandler)
