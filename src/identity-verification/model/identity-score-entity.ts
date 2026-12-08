import type { ConsentEntity } from '@src/consents/model/database/consent-entity'
import type { IdentityVerificationProviderResult } from '@src/identity-verification/model/identity-verification-provider'

import { nowSeconds } from '@common/util/time'

const IDENTITY_SCORE_TTL_SECONDS = 2 * 60 * 60 // 2 hrs

export interface IdentityScoreEntity {
  consentId: string
  identityVerificationStatus: string
  personalDetailsScore: number
  sessionId: string
  ttl: number
}

export const toIdentityScoreEntity = (
  identityVerificationProviderResult: IdentityVerificationProviderResult,
  consentEntity: ConsentEntity
): IdentityScoreEntity => {
  const now = nowSeconds()
  return {
    consentId: consentEntity.consentId,
    identityVerificationStatus: identityVerificationProviderResult.identityVerificationStatus,
    personalDetailsScore: identityVerificationProviderResult.personalDetailsScore,
    sessionId: consentEntity.sessionId,
    ttl: now + IDENTITY_SCORE_TTL_SECONDS
  }
}
