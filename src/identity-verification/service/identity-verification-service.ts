import type { PersonIdentityRepository } from '@common/client/person-identity-repository'
import type { SessionRepository } from '@common/client/session-repository'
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
  type IdentityVerificationRequest,
  identityVerificationRequestSchema
} from '@src/identity-verification/model/identity-verification-request'
import { toPersonDetails } from '@src/identity-verification/model/person-details'

export type IdentityVerificationService = (records: SQSRecord[]) => Promise<SQSBatchItemFailure[]>

export interface IdentityVerificationServiceCollaborators {
  consentsRepository: ConsentsRepository
  identityScoreRepository: IdentityScoreRepository
  identityVerificationProvider: IdentityVerificationProvider
  personIdentityRepository: PersonIdentityRepository
  sessionRepository: SessionRepository
  tokenRetrievalService: TokenRetrievalService<EndpointProfile>
}

export const createIdentityVerificationService = (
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

    const consentEntity = await collaborators.consentsRepository.getConsentByConsentId(
      identityVerificationRequest.consentId
    )
    if (!consentEntity) {
      throw new Error(`Consent not found [consent_id: ${identityVerificationRequest.consentId}]`)
    }

    const { profile, session } = await requireSessionContext(
      collaborators.sessionRepository,
      consentEntity.sessionId
    )

    const accessToken = await collaborators.tokenRetrievalService.retrieveToken(profile)
    if (!accessToken) throw new NoUsableTokenError(profile)

    const personIdentity = await collaborators.personIdentityRepository.findBySessionId(
      session.sessionId
    )
    if (!personIdentity) {
      throw new Error(`Person identity not found for session [session_id]: ${session.sessionId}]`)
    }

    const verifiedIdentity = await collaborators.identityVerificationProvider.verify({
      accessToken,
      consentId: identityVerificationRequest.consentId,
      endpointUrl: '',
      profile,
      personDetails: toPersonDetails(personIdentity)
    })

    const identityScoreEntity = toIdentityScoreEntity(verifiedIdentity, session.sessionId)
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
