import type { IdentityVerificationParams } from '@src/identity-verification/model/identity-verification-provider'

export interface EcospendIdentityVerificationRequest {
  date_of_birth: string
  first_name: string
  surname: string
}

export const toEcospendIdentityVerificationRequest = (
  params: IdentityVerificationParams
): EcospendIdentityVerificationRequest => ({
  date_of_birth: params.personDetails.dateOfBirth,
  first_name: params.personDetails.firstName,
  surname: params.personDetails.surname
})
