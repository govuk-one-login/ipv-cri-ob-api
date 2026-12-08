import type { PersonIdentityRepository } from '@common/client/person-identity-repository'
import type { SessionRepository } from '@common/client/session-repository'
import type { SSMConfigProvider } from '@common/client/ssm-config-provider'
import type { EndpointProfile } from '@common/model/endpoint-profile'
import type { TokenRetrievalService } from '@govuk-one-login/cri-token-rotator'
import type { ConsentsRepository } from '@src/consents/client/consents-repository'
import type { IdentityScoreRepository } from '@src/identity-verification/client/identity-score-repository'
import type { IdentityVerificationProvider } from '@src/identity-verification/model/identity-verification-provider'
import type { SQSBatchItemFailure, SQSRecord } from 'aws-lambda'

import { NoUsableTokenError } from '@common/error'
import { requireSessionContext } from '@common/service/session-context'
import { describeZodIssues } from '@common/util/zod'
import { logger } from '@govuk-one-login/cri-logger'
import { toIdentityScoreEntity } from '@src/identity-verification/model/identity-score-entity'
import {
  type IdentityVerificationConfig,
  identityVerificationConfigSchema
} from '@src/identity-verification/model/identity-verification-config'
import {
  type IdentityVerificationRequest,
  identityVerificationRequestSchema
} from '@src/identity-verification/model/identity-verification-request'
import { toPersonDetails } from '@src/identity-verification/model/person-details'

export type IdentityVerificationService = (records: SQSRecord[]) => Promise<SQSBatchItemFailure[]>

export interface IdentityVerificationServiceCollaborators {
  consentsRepository: ConsentsRepository
  externalConfigProvider: SSMConfigProvider
  identityScoreRepository: IdentityScoreRepository
  identityVerificationProvider: IdentityVerificationProvider
  personIdentityRepository: PersonIdentityRepository
  sessionRepository: SessionRepository
  tokenRetrievalService: TokenRetrievalService<EndpointProfile>
}

interface IdentityVerificationServiceConfig {
  identityVerificationConfigPathPrefix: string
}

export const createIdentityVerificationService = (
  config: IdentityVerificationServiceConfig,
  collaborators: IdentityVerificationServiceCollaborators
): IdentityVerificationService => {
  const processRecord = async (record: SQSRecord): Promise<void> => {
    const parsedRequest = identityVerificationRequestSchema.safeParse(record.body)
    if (!parsedRequest.success) {
      throw new Error(
        `Invalid identity verification request: ${describeZodIssues(parsedRequest.error)}`
      )
    }
    const identityVerificationRequest: IdentityVerificationRequest = parsedRequest.data
    logger.appendKeys({ consent_id: identityVerificationRequest.consentId })

    const consentEntity = await collaborators.consentsRepository.getConsentByConsentId(
      identityVerificationRequest.consentId
    )
    if (!consentEntity) {
      // a missing consent here probably means it has been replaced by a newer one and can be ignored
      logger.warn('Consent not found, skipping identity verification')
      return
    }

    const { profile, session } = await requireSessionContext(
      collaborators.sessionRepository,
      consentEntity.sessionId
    )

    const existingIdentityScore =
      await collaborators.identityScoreRepository.getIdentityScoreBySessionId(session.sessionId)
    if (existingIdentityScore?.consentId === consentEntity.consentId) {
      // a user retrying the CRI will generate a new consent id for each attempt, this check catches any dupes in the queue
      logger.info('Consent already has an identity score, skipping identity verification')
      return
    }

    const rawConfig = await collaborators.externalConfigProvider.get(
      `${config.identityVerificationConfigPathPrefix}/${profile}`
    )
    const parsedConfig = identityVerificationConfigSchema.safeParse(rawConfig)
    if (!parsedConfig.success) {
      throw new Error(
        `Invalid identity verification config: ${describeZodIssues(parsedConfig.error)}`
      )
    }
    const identityVerificationConfig: IdentityVerificationConfig = parsedConfig.data

    const accessToken = await collaborators.tokenRetrievalService.retrieveToken(profile)
    if (!accessToken) throw new NoUsableTokenError(profile)

    const personIdentity = await collaborators.personIdentityRepository.findBySessionId(
      session.sessionId
    )
    if (!personIdentity) {
      throw new Error(`Person identity not found for session [session_id: ${session.sessionId}]`)
    }

    const verifiedIdentity = await collaborators.identityVerificationProvider.verify({
      accessToken,
      consentId: identityVerificationRequest.consentId,
      endpointUrl: identityVerificationConfig.endpointUrl,
      profile,
      personDetails: toPersonDetails(personIdentity)
    })

    const identityScoreEntity = toIdentityScoreEntity(verifiedIdentity, consentEntity)
    await collaborators.identityScoreRepository.putIdentityScore(identityScoreEntity)
  }

  return async (records) => {
    const results = await Promise.allSettled(records.map(processRecord))
    return results.flatMap((result, index): SQSBatchItemFailure[] => {
      if (result.status === 'fulfilled') {
        return []
      }
      const { messageId } = records[index]!
      logger.error('Failed to process identity verification', {
        error: result.reason,
        message_id: messageId
      })
      return [{ itemIdentifier: messageId }]
    })
  }
}
