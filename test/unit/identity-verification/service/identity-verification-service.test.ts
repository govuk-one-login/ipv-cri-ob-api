import type { PersonIdentityRepository } from '@common/client/person-identity-repository'
import type { SessionRepository } from '@common/client/session-repository'
import type { SSMConfigProvider } from '@common/client/ssm-config-provider'
import type { TokenRetrievalService } from '@govuk-one-login/cri-token-rotator'
import type { PersonIdentityItem, SessionItem } from '@govuk-one-login/cri-types'
import type { ConsentsRepository } from '@src/consents/client/consents-repository'
import type { ConsentEntity } from '@src/consents/model/database/consent-entity'
import type { IdentityScoreRepository } from '@src/identity-verification/client/identity-score-repository'
import type { IdentityScoreEntity } from '@src/identity-verification/model/identity-score-entity'
import type {
  IdentityVerificationParams,
  IdentityVerificationProvider
} from '@src/identity-verification/model/identity-verification-provider'
import type { SQSRecord } from 'aws-lambda'
import type { MockInstance } from 'vitest'

import { NoUsableTokenError, SessionNotFoundError } from '@common/error'
import { EndpointProfile } from '@common/model/endpoint-profile'
import { OAuthClientId } from '@common/model/oauth-client-id'
import { logger } from '@govuk-one-login/cri-logger'
import { createIdentityVerificationService } from '@src/identity-verification/service/identity-verification-service'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const ACCESS_TOKEN = 'test-access-token'
const CONSENT_ID = 'consent-123'
const ENDPOINT_URL = 'https://provider.test/api/v3.0/consents/{consentId}/identity-verification'
const IDENTITY_VERIFICATION_CONFIG_PATH_PREFIX = '/prefix/identity-verification'
const NOW_SECONDS = 690_811_200
const SESSION_ID = 'session-123'

const requestBody = JSON.stringify({ consentId: CONSENT_ID })

const consentEntity: ConsentEntity = {
  bankConsentUrl: 'https://bank.test/consent/abc',
  bankConsentUrlExpiresAtSeconds: NOW_SECONDS + 240,
  bankId: 'iron-bank',
  consentId: CONSENT_ID,
  sessionId: SESSION_ID,
  ttl: NOW_SECONDS + 7200
}

const personIdentity = {
  birthDates: [{ value: '1867-07-08' }],
  expiryDate: 0,
  names: [
    {
      nameParts: [
        { type: 'GivenName', value: 'Scrooge' },
        { type: 'FamilyName', value: 'McDuck' }
      ]
    }
  ],
  sessionId: SESSION_ID
} as PersonIdentityItem

const buildRecord = (messageId: string, body: string): SQSRecord =>
  ({ body, messageId }) as SQSRecord

const buildSession = (clientId: string = OAuthClientId.IPV_CORE_STUB): SessionItem =>
  ({
    clientId,
    clientSessionId: 'client-session-123',
    sessionId: SESSION_ID
  }) as SessionItem

const buildTestContext = () => {
  const getConsentByConsentId = vi
    .fn<ConsentsRepository['getConsentByConsentId']>()
    .mockResolvedValue(consentEntity)
  const findSessionBySessionId = vi
    .fn<SessionRepository['findBySessionId']>()
    .mockResolvedValue(buildSession())
  const getExternalConfig = vi
    .fn<SSMConfigProvider['get']>()
    .mockResolvedValue({ 'endpoint-url': ENDPOINT_URL })
  const retrieveToken = vi
    .fn<TokenRetrievalService<EndpointProfile>['retrieveToken']>()
    .mockResolvedValue(ACCESS_TOKEN)
  const findPersonIdentityBySessionId = vi
    .fn<PersonIdentityRepository['findBySessionId']>()
    .mockResolvedValue(personIdentity)
  const verify = vi.fn<IdentityVerificationProvider['verify']>().mockResolvedValue({
    identityVerificationStatus: 'Match',
    personalDetailsScore: 9
  })
  const getIdentityScoreBySessionId = vi
    .fn<IdentityScoreRepository['getIdentityScoreBySessionId']>()
    .mockResolvedValue(undefined)
  const putIdentityScore = vi
    .fn<IdentityScoreRepository['putIdentityScore']>()
    .mockResolvedValue(undefined)

  const identityVerificationService = createIdentityVerificationService(
    { identityVerificationConfigPathPrefix: IDENTITY_VERIFICATION_CONFIG_PATH_PREFIX },
    {
      consentsRepository: {
        getConsentByConsentId,
        getConsentBySessionId: vi.fn(),
        putConsent: vi.fn()
      },
      externalConfigProvider: { get: getExternalConfig },
      identityScoreRepository: { getIdentityScoreBySessionId, putIdentityScore },
      identityVerificationProvider: { verify },
      personIdentityRepository: { findBySessionId: findPersonIdentityBySessionId },
      sessionRepository: { findByAccessToken: vi.fn(), findBySessionId: findSessionBySessionId },
      tokenRetrievalService: { retrieveToken }
    }
  )

  return {
    findPersonIdentityBySessionId,
    findSessionBySessionId,
    getConsentByConsentId,
    getExternalConfig,
    getIdentityScoreBySessionId,
    identityVerificationService,
    putIdentityScore,
    retrieveToken,
    verify
  }
}

let errorSpy: MockInstance<typeof logger.error>

beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(NOW_SECONDS * 1000)
  errorSpy = vi.spyOn(logger, 'error').mockImplementation(() => {})
})

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

describe('createIdentityVerificationService', () => {
  it('stores the identity score for the session that owns the consent', async () => {
    const { identityVerificationService, putIdentityScore } = buildTestContext()

    const result = await identityVerificationService([buildRecord('message-1', requestBody)])

    expect(result).toEqual([])
    expect(putIdentityScore).toHaveBeenCalledWith({
      consentId: CONSENT_ID,
      identityVerificationStatus: 'Match',
      personalDetailsScore: 9,
      sessionId: SESSION_ID,
      ttl: NOW_SECONDS + 7200
    } satisfies IdentityScoreEntity)
  })

  it('verifies the person details against the consent', async () => {
    const { identityVerificationService, verify } = buildTestContext()

    await identityVerificationService([buildRecord('message-1', requestBody)])

    expect(verify).toHaveBeenCalledWith({
      accessToken: ACCESS_TOKEN,
      consentId: CONSENT_ID,
      endpointUrl: ENDPOINT_URL,
      personDetails: { dateOfBirth: '1867-07-08', firstName: 'Scrooge', surname: 'McDuck' },
      profile: EndpointProfile.STUB
    } satisfies IdentityVerificationParams)
  })

  it('reads the config for the profile the session maps to', async () => {
    const { findSessionBySessionId, getExternalConfig, identityVerificationService, verify } =
      buildTestContext()
    findSessionBySessionId.mockResolvedValue(buildSession(OAuthClientId.IPV_CORE))

    await identityVerificationService([buildRecord('message-1', requestBody)])

    expect(getExternalConfig).toHaveBeenCalledWith(
      `${IDENTITY_VERIFICATION_CONFIG_PATH_PREFIX}/${EndpointProfile.LIVE}`
    )
    expect(verify).toHaveBeenCalledWith(expect.objectContaining({ profile: EndpointProfile.LIVE }))
  })

  it('skips a consent that already has an identity score', async () => {
    const { getIdentityScoreBySessionId, identityVerificationService, putIdentityScore, verify } =
      buildTestContext()
    getIdentityScoreBySessionId.mockResolvedValue({
      consentId: CONSENT_ID,
      identityVerificationStatus: 'Match',
      personalDetailsScore: 9,
      sessionId: SESSION_ID,
      ttl: NOW_SECONDS + 7200
    })

    const result = await identityVerificationService([buildRecord('message-1', requestBody)])

    expect(result).toEqual([])
    expect(verify).not.toHaveBeenCalled()
    expect(putIdentityScore).not.toHaveBeenCalled()
  })

  it('rescores a session whose identity score is for an earlier consent', async () => {
    const { getIdentityScoreBySessionId, identityVerificationService, putIdentityScore } =
      buildTestContext()
    getIdentityScoreBySessionId.mockResolvedValue({
      consentId: 'earlier-consent',
      identityVerificationStatus: 'NoMatch',
      personalDetailsScore: 0,
      sessionId: SESSION_ID,
      ttl: NOW_SECONDS + 7200
    })

    const result = await identityVerificationService([buildRecord('message-1', requestBody)])

    expect(result).toEqual([])
    expect(putIdentityScore).toHaveBeenCalledWith(
      expect.objectContaining({
        consentId: CONSENT_ID,
        sessionId: SESSION_ID,
        identityVerificationStatus: 'Match'
      })
    )
  })

  it('skips a consent that is not found because a newer consent replaced it', async () => {
    const { getConsentByConsentId, identityVerificationService, verify } = buildTestContext()
    getConsentByConsentId.mockResolvedValue(undefined)

    const result = await identityVerificationService([buildRecord('message-1', requestBody)])

    expect(result).toEqual([])
    expect(verify).not.toHaveBeenCalled()
  })

  it('fails a malformed request', async () => {
    const { identityVerificationService, verify } = buildTestContext()

    const result = await identityVerificationService([buildRecord('message-1', '{}')])

    expect(result).toEqual([{ itemIdentifier: 'message-1' }])
    expect(verify).not.toHaveBeenCalled()
    expect(errorSpy).toHaveBeenCalledWith('Failed to process identity verification', {
      error: expect.objectContaining({
        message:
          'Invalid identity verification request: consentId: Invalid input: expected string, received undefined'
      }),
      message_id: 'message-1'
    })
  })

  it('fails a request whose session is not found', async () => {
    const { findSessionBySessionId, identityVerificationService, verify } = buildTestContext()
    findSessionBySessionId.mockResolvedValue(undefined)

    const result = await identityVerificationService([buildRecord('message-1', requestBody)])

    expect(result).toEqual([{ itemIdentifier: 'message-1' }])
    expect(verify).not.toHaveBeenCalled()
    expect(errorSpy).toHaveBeenCalledWith('Failed to process identity verification', {
      error: expect.any(SessionNotFoundError),
      message_id: 'message-1'
    })
  })

  it('fails a request when the config is invalid', async () => {
    const { getExternalConfig, identityVerificationService, verify } = buildTestContext()
    getExternalConfig.mockResolvedValue({ 'endpoint-url': 'https://provider.test/no-placeholder' })

    const result = await identityVerificationService([buildRecord('message-1', requestBody)])

    expect(result).toEqual([{ itemIdentifier: 'message-1' }])
    expect(verify).not.toHaveBeenCalled()
    expect(errorSpy).toHaveBeenCalledWith('Failed to process identity verification', {
      error: expect.objectContaining({
        message: 'Invalid identity verification config: endpoint-url: must contain {consentId}'
      }),
      message_id: 'message-1'
    })
  })

  it('fails a request when no token is available for the profile', async () => {
    const { identityVerificationService, retrieveToken, verify } = buildTestContext()
    retrieveToken.mockResolvedValue(undefined)

    const result = await identityVerificationService([buildRecord('message-1', requestBody)])

    expect(result).toEqual([{ itemIdentifier: 'message-1' }])
    expect(verify).not.toHaveBeenCalled()
    expect(errorSpy).toHaveBeenCalledWith('Failed to process identity verification', {
      error: expect.any(NoUsableTokenError),
      message_id: 'message-1'
    })
  })

  it('fails a request whose person identity is not found', async () => {
    const { findPersonIdentityBySessionId, identityVerificationService, verify } =
      buildTestContext()
    findPersonIdentityBySessionId.mockResolvedValue(undefined)

    const result = await identityVerificationService([buildRecord('message-1', requestBody)])

    expect(result).toEqual([{ itemIdentifier: 'message-1' }])
    expect(verify).not.toHaveBeenCalled()
    expect(errorSpy).toHaveBeenCalledWith('Failed to process identity verification', {
      error: expect.objectContaining({
        message: 'Person identity not found for session [session_id: session-123]'
      }),
      message_id: 'message-1'
    })
  })

  it('fails a request that cannot be verified', async () => {
    const { identityVerificationService, putIdentityScore, verify } = buildTestContext()
    verify.mockRejectedValue(new Error('identity verification response was not OK'))

    const result = await identityVerificationService([buildRecord('message-1', requestBody)])

    expect(result).toEqual([{ itemIdentifier: 'message-1' }])
    expect(putIdentityScore).not.toHaveBeenCalled()
  })

  it('fails a request whose identity score cannot be stored', async () => {
    const { identityVerificationService, putIdentityScore } = buildTestContext()
    putIdentityScore.mockRejectedValue(new Error('DynamoDB unavailable'))

    const result = await identityVerificationService([buildRecord('message-1', requestBody)])

    expect(result).toEqual([{ itemIdentifier: 'message-1' }])
  })

  it('fails only the records that fail in a batch', async () => {
    const { identityVerificationService } = buildTestContext()

    const result = await identityVerificationService([
      buildRecord('message-1', requestBody),
      buildRecord('message-2', 'not json'),
      buildRecord('message-3', requestBody)
    ])

    expect(result).toEqual([{ itemIdentifier: 'message-2' }])
  })
})
