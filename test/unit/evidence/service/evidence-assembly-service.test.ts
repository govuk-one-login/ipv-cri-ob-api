import type { SessionRepository } from '@common/client/session-repository'
import type { SessionItem } from '@govuk-one-login/cri-types'
import type { ConsentsRepository } from '@src/consents/client/consents-repository'
import type { ConsentEntity } from '@src/consents/model/database/consent-entity'
import type { EvidenceAssemblyService } from '@src/evidence/service/evidence-assembly-service'
import type { IdentityScoreRepository } from '@src/identity-verification/client/identity-score-repository'
import type { IdentityScoreEntity } from '@src/identity-verification/model/identity-score-entity'

import { BadRequestError } from '@common/error/bad-request-error'
import { SessionNotFoundError } from '@common/error/session-not-found-error'
import { OAuthClientId } from '@common/model/oauth-client-id'
import { logger } from '@govuk-one-login/cri-logger'
import { createEvidenceAssemblyService } from '@src/evidence/service/evidence-assembly-service'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const CONSENT_ID = 'consent-123'
const SESSION_ID = 'session-123'

const buildSession = (): SessionItem =>
  ({
    clientId: OAuthClientId.IPV_CORE_STUB,
    clientSessionId: 'client-session-1',
    sessionId: SESSION_ID
  }) as SessionItem

const buildConsentEntity = (): ConsentEntity => ({
  bankConsentUrl: 'https://bank.example.test/consent',
  bankConsentUrlExpiresAtSeconds: 690_768_040,
  bankId: 'iron-bank',
  consentId: CONSENT_ID,
  sessionId: SESSION_ID,
  ttl: 690_768_000
})

const buildIdentityScoreEntity = (
  overrides: Partial<IdentityScoreEntity> = {}
): IdentityScoreEntity => ({
  consentId: CONSENT_ID,
  identityVerificationStatus: 'VERIFIED',
  personalDetailsScore: 0.9,
  sessionId: SESSION_ID,
  ttl: 690_768_000,
  ...overrides
})

describe('evidence-assembly-service', () => {
  let consentsRepository: ConsentsRepository
  let identityScoreRepository: IdentityScoreRepository
  let sessionRepository: SessionRepository
  let evidenceAssemblyService: EvidenceAssemblyService

  beforeEach(() => {
    consentsRepository = {
      getConsentByConsentId: vi.fn(),
      getConsentBySessionId: vi.fn().mockResolvedValue(buildConsentEntity()),
      putConsent: vi.fn()
    }
    identityScoreRepository = {
      getIdentityScoreBySessionId: vi.fn(),
      putIdentityScore: vi.fn()
    }
    sessionRepository = {
      findByAccessToken: vi.fn(),
      findBySessionId: vi.fn().mockResolvedValue(buildSession())
    }
    evidenceAssemblyService = createEvidenceAssemblyService({
      consentsRepository,
      identityScoreRepository,
      sessionRepository
    })

    vi.spyOn(logger, 'info').mockImplementation(() => {})
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('is ready when the identity score belongs to the current consent', async () => {
    vi.mocked(identityScoreRepository.getIdentityScoreBySessionId).mockResolvedValue(
      buildIdentityScoreEntity({ consentId: CONSENT_ID })
    )

    await expect(evidenceAssemblyService(SESSION_ID)).resolves.toEqual({ ready: true })
  })

  it('is not ready when there is no identity score', async () => {
    vi.mocked(identityScoreRepository.getIdentityScoreBySessionId).mockResolvedValue(undefined)

    await expect(evidenceAssemblyService(SESSION_ID)).resolves.toEqual({ ready: false })
  })

  it('is not ready when the identity score belongs to an earlier consent', async () => {
    vi.mocked(identityScoreRepository.getIdentityScoreBySessionId).mockResolvedValue(
      buildIdentityScoreEntity({ consentId: 'consent-from-earlier-attempt' })
    )

    await expect(evidenceAssemblyService(SESSION_ID)).resolves.toEqual({ ready: false })
  })

  it('throws BadRequestError when the session has no consent', async () => {
    vi.mocked(consentsRepository.getConsentBySessionId).mockResolvedValue(undefined)

    await expect(evidenceAssemblyService(SESSION_ID)).rejects.toBeInstanceOf(BadRequestError)
  })

  it('throws SessionNotFoundError when the session is missing', async () => {
    vi.mocked(sessionRepository.findBySessionId).mockResolvedValue(undefined)

    await expect(evidenceAssemblyService(SESSION_ID)).rejects.toBeInstanceOf(SessionNotFoundError)
  })
})
