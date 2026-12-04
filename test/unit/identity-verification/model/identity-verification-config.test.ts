import { identityVerificationConfigSchema } from '@src/identity-verification/model/identity-verification-config'
import { describe, expect, it } from 'vitest'

const ENDPOINT_URL = 'https://provider.test/api/v3.0/consents/{consentId}/identity-verification'

describe('identityVerificationConfigSchema', () => {
  it('maps endpoint-url to endpointUrl', () => {
    expect(identityVerificationConfigSchema.parse({ 'endpoint-url': ENDPOINT_URL })).toEqual({
      endpointUrl: ENDPOINT_URL
    })
  })

  it('rejects an endpoint url without the consent id placeholder', () => {
    const result = identityVerificationConfigSchema.safeParse({
      'endpoint-url': 'https://provider.test/api/v3.0/consents/identity-verification'
    })

    expect(result.success).toBe(false)
  })

  it('rejects an endpoint url that is not a url', () => {
    const result = identityVerificationConfigSchema.safeParse({
      'endpoint-url': 'not a url {consentId}'
    })

    expect(result.success).toBe(false)
  })

  it('rejects when endpoint-url is missing', () => {
    expect(identityVerificationConfigSchema.safeParse({}).success).toBe(false)
  })
})
