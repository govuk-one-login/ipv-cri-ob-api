import type { SQSBatchResponse, SQSEvent } from 'aws-lambda'

import { createBaseHttpClient } from '@common/client/base-http-client'
import { dynamoDBDocumentClient } from '@common/client/dynamodb-client'
import { createPersonIdentityRepository } from '@common/client/person-identity-repository'
import { createSessionRepository } from '@common/client/session-repository'
import { ssmConfigProvider } from '@common/client/ssm-config-provider'
import { latencyRecorder, resultRecorder } from '@common/handler/middleware/recorders'
import { EndpointProfile } from '@common/model/endpoint-profile'
import { requireEnv } from '@common/util/env'
import { injectLambdaContext, logger } from '@govuk-one-login/cri-logger'
import { logMetrics, metrics } from '@govuk-one-login/cri-metrics'
import { createTokenRetrievalService } from '@govuk-one-login/cri-token-rotator'
import { createDynamoTokenRepository } from '@govuk-one-login/cri-token-rotator/dynamodb'
import { createConsentsRepository } from '@src/consents/client/consents-repository'
import { createEcospendIdentityVerificationProvider } from '@src/identity-verification/client/ecospend-identity-verification-provider'
import { createIdentityScoreRepository } from '@src/identity-verification/client/identity-score-repository'
import { createIdentityVerificationService } from '@src/identity-verification/service/identity-verification-service'

import middy from '@middy/core'

const identityVerificationConfigPathPrefix = `/${requireEnv('PARAMETER_PREFIX')}/identity-verification`

const dynamoTokenRepository = createDynamoTokenRepository(
  { tableName: requireEnv('TOKEN_ROTATOR_DB_TABLE_NAME') },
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

const personIdentityRepository = createPersonIdentityRepository(
  { tableName: requireEnv('PERSON_IDENTITY_DB_TABLE_NAME') },
  dynamoDBDocumentClient
)

const sessionRepository = createSessionRepository(
  { tableName: requireEnv('SESSION_DB_TABLE_NAME') },
  dynamoDBDocumentClient
)

const tokenRetrievalService = createTokenRetrievalService(
  { profiles: Object.values(EndpointProfile) },
  { tokenRepository: dynamoTokenRepository }
)

const identityVerificationProvider = createEcospendIdentityVerificationProvider({
  httpClient: createBaseHttpClient({
    endpointName: 'ecospend-identity-verification',
    timeoutMs: 20_000 // 10_000 is the default, we can lower this if we find that ecospend are quick enough with this check
  })
})

const identityVerificationService = createIdentityVerificationService(
  { identityVerificationConfigPathPrefix },
  {
    consentsRepository,
    externalConfigProvider: ssmConfigProvider,
    identityScoreRepository,
    identityVerificationProvider,
    personIdentityRepository,
    sessionRepository,
    tokenRetrievalService
  }
)

const lambdaHandler = async (event: SQSEvent): Promise<SQSBatchResponse> => {
  logger.info('Lambda invoked')
  const batchItemFailures = await identityVerificationService(event.Records)
  return { batchItemFailures }
}

export const handler = middy<SQSEvent, SQSBatchResponse>()
  .use(latencyRecorder()) // latencyRecorder is first
  .use(resultRecorder())
  .use(injectLambdaContext(logger, { resetKeys: true }))
  .use(logMetrics(metrics, { captureColdStartMetric: true }))
  .handler(lambdaHandler)
