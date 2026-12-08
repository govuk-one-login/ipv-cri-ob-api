import { z } from 'zod'

export const EcospendIdentityVerificationStatus = {
  CLOSED: 'Closed',
  DATA_NOT_FOUND: 'DataNotFound',
  DECEASED: 'Deceased',
  FAILED: 'Failed',
  MATCH: 'Match',
  NO_MATCH: 'NoMatch',
  PARTIAL_MATCH: 'PartialMatch',
  UNABLE_TO_CHECK: 'UnableToCheck'
} as const

export interface EcospendIdentityVerificationResponse {
  address_score: number
  consent_id: string
  id: string
  personal_details_score: number
  status: EcospendIdentityVerificationStatus
}

export type EcospendIdentityVerificationStatus =
  (typeof EcospendIdentityVerificationStatus)[keyof typeof EcospendIdentityVerificationStatus]

export const ecospendIdentityVerificationResponseSchema = z
  .object({
    personal_details_score: z.number(),
    address_score: z.number(),
    status: z.enum(EcospendIdentityVerificationStatus),
    consent_id: z.string().min(1),
    id: z.string().min(1)
  })
  .transform((response) => ({
    personalDetailsScore: response.personal_details_score,
    addressScore: response.address_score,
    status: response.status,
    consentId: response.consent_id,
    id: response.id
  }))
