import type { SessionRepository } from '@common/client/session-repository'
import type { ConsentsRepository } from '@src/consents/client/consents-repository'
import type { IdentityScoreRepository } from '@src/identity-verification/client/identity-score-repository'

import { BadRequestError } from '@common/error/bad-request-error'
import { requireSessionContext } from '@common/service/session-context'
import { logger } from '@govuk-one-login/cri-logger'

export type EvidenceAssemblyService = (sessionId: string) => Promise<{ ready: boolean }>

export interface EvidenceServiceCollaborators {
  consentsRepository: ConsentsRepository
  identityScoreRepository: IdentityScoreRepository
  sessionRepository: SessionRepository
}

export const createEvidenceAssemblyService = (
  collaborators: EvidenceServiceCollaborators
): EvidenceAssemblyService => {
  return async (sessionId) => {
    const { session } = await requireSessionContext(collaborators.sessionRepository, sessionId)

    const consentEntity = await collaborators.consentsRepository.getConsentBySessionId(
      session.sessionId
    )
    if (!consentEntity) throw new BadRequestError('No consent found for session')
    logger.appendKeys({ consent_id: consentEntity.consentId })

    const identityScore = await collaborators.identityScoreRepository.getIdentityScoreBySessionId(
      session.sessionId
    )

    if (identityScore?.consentId !== consentEntity.consentId) {
      logger.info('Identity score not yet available for consent')
      return { ready: false }
    }

    logger.info('Identity score available for consent')
    return { ready: true }
  }
}
