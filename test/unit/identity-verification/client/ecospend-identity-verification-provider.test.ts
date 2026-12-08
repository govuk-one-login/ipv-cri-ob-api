import type { BaseHttpClient } from '@common/client/base-http-client'
import type {
  IdentityVerificationParams,
  IdentityVerificationProviderResult
} from '@src/identity-verification/model/identity-verification-provider'

import { EndpointProfile } from '@common/model/endpoint-profile'
import { createEcospendIdentityVerificationProvider } from '@src/identity-verification/client/ecospend-identity-verification-provider'
import { describe, expect, it, vi } from 'vitest'

const ACCESS_TOKEN = 'test-access-token'

const identityVerificationParams: IdentityVerificationParams = {
  accessToken: ACCESS_TOKEN,
  consentId: 'consent-123',
  endpointUrl: 'https://ecospend.test/api/v3.0/consents/{consentId}/identity-verification',
  personDetails: { dateOfBirth: '1867-07-08', firstName: 'Scrooge', surname: 'McDuck' },
  profile: EndpointProfile.UAT
}

const verifiedIdentity: IdentityVerificationProviderResult = {
  identityVerificationStatus: 'Match',
  personalDetailsScore: 9
}

const ecospendResponse = {
  address_score: 0,
  consent_id: 'consent-123',
  id: 'verification-123',
  personal_details_score: 9,
  status: 'Match'
}

const createTestContext = () => {
  const postJson = vi.fn().mockResolvedValue(ecospendResponse)
  const httpClient: BaseHttpClient = { get: vi.fn(), postJson }
  const identityVerificationProvider = createEcospendIdentityVerificationProvider({ httpClient })

  return { identityVerificationProvider, postJson }
}

describe('createEcospendIdentityVerificationProvider', () => {
  it('sends the person details to the consent identity verification url', async () => {
    const { identityVerificationProvider, postJson } = createTestContext()

    await identityVerificationProvider.verify(identityVerificationParams)

    expect(postJson).toHaveBeenCalledWith({
      accessToken: ACCESS_TOKEN,
      body: {
        date_of_birth: '1867-07-08',
        first_name: 'Scrooge',
        surname: 'McDuck'
      },
      profile: EndpointProfile.UAT,
      url: 'https://ecospend.test/api/v3.0/consents/consent-123/identity-verification'
    })
  })

  it('maps a valid response', async () => {
    const { identityVerificationProvider } = createTestContext()

    await expect(identityVerificationProvider.verify(identityVerificationParams)).resolves.toEqual(
      verifiedIdentity
    )
  })

  it('rejects a response that is missing a required field', async () => {
    const { identityVerificationProvider, postJson } = createTestContext()
    const { personal_details_score: _omitted, ...withoutScore } = ecospendResponse
    postJson.mockResolvedValue(withoutScore)

    await expect(identityVerificationProvider.verify(identityVerificationParams)).rejects.toThrow(
      'Unexpected ecospend identity verification response body: personal_details_score: Invalid input: expected number, received undefined [endpoint profile: UAT]'
    )
  })

  it('rejects an unknown status', async () => {
    const { identityVerificationProvider, postJson } = createTestContext()
    postJson.mockResolvedValue({ ...ecospendResponse, status: 'NotReallySure' })

    await expect(identityVerificationProvider.verify(identityVerificationParams)).rejects.toThrow(
      'Unexpected ecospend identity verification response body: status'
    )
  })

  it('rejects a retriable failure status', async () => {
    const { identityVerificationProvider, postJson } = createTestContext()
    postJson.mockResolvedValue({ ...ecospendResponse, status: 'Failed' })

    await expect(identityVerificationProvider.verify(identityVerificationParams)).rejects.toThrow(
      'Ecospend identity verification failed, returning to queue [endpoint profile: UAT]'
    )
  })

  it('propagates fetch failures', async () => {
    const { identityVerificationProvider, postJson } = createTestContext()
    const transportError = new Error('identity verification request returned 503')
    postJson.mockRejectedValue(transportError)

    await expect(identityVerificationProvider.verify(identityVerificationParams)).rejects.toBe(
      transportError
    )
  })
})
