import type { EndpointProfile } from '@common/model/endpoint-profile'
import type { PersonDetails } from '@src/identity-verification/model/person-details'

export interface IdentityVerificationParams {
  accessToken: string
  consentId: string
  endpointUrl: string
  personDetails: PersonDetails
  profile: EndpointProfile
}

export interface IdentityVerificationProvider {
  verify: (params: IdentityVerificationParams) => Promise<IdentityVerificationProviderResult>
}

export interface IdentityVerificationProviderResult {
  identityVerificationStatus: string
  personalDetailsScore: number
}
