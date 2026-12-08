import type { IdentityVerificationParams } from '@src/identity-verification/model/identity-verification-provider'

import { EndpointProfile } from '@common/model/endpoint-profile'
import {
  toEcospendIdentityVerificationRequest,
  toEcospendIdentityVerificationUrl
} from '@src/identity-verification/model/ecospend/ecospend-identity-verification-request'
import { describe, expect, it } from 'vitest'

const buildParams = (
  overrides: Partial<IdentityVerificationParams> = {}
): IdentityVerificationParams => ({
  accessToken: 'test-access-token',
  consentId: 'consent-123',
  endpointUrl: 'https://provider.test/api/v3.0/consents/{consentId}/identity-verification',
  personDetails: { dateOfBirth: '1867-07-08', firstName: 'Scrooge', surname: 'McDuck' },
  profile: EndpointProfile.STUB,
  ...overrides
})

describe('toEcospendIdentityVerificationRequest', () => {
  it('maps the person details', () => {
    expect(toEcospendIdentityVerificationRequest(buildParams())).toEqual({
      date_of_birth: '1867-07-08',
      first_name: 'Scrooge',
      surname: 'McDuck'
    })
  })
})

describe('toEcospendIdentityVerificationUrl', () => {
  it('puts the consent id into the endpoint url', () => {
    expect(toEcospendIdentityVerificationUrl(buildParams())).toBe(
      'https://provider.test/api/v3.0/consents/consent-123/identity-verification'
    )
  })

  it('encodes the consent id', () => {
    expect(toEcospendIdentityVerificationUrl(buildParams({ consentId: 'a/b?c' }))).toBe(
      'https://provider.test/api/v3.0/consents/a%2Fb%3Fc/identity-verification'
    )
  })
})
