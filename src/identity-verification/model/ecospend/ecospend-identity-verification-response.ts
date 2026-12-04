import type { IdentityVerificationProviderResult } from '@src/identity-verification/model/identity-verification-provider'

export interface EcospendIdentityVerificationResponse {
  address_score: number
  consent_id: string
  id: string
  personal_details_score: number
  status: string
}

import { z } from 'zod'

export const ecospendIdentityVerificationResponseSchema = z
  .object({
    personal_details_score: z.number(),
    address_score: z.number(),
    status: z.string().min(1),
    consent_id: z.string().min(1),
    id: z.string().min(1)
  })
  .transform((response): IdentityVerificationProviderResult => ({
    personalDetailsScore: response.personal_details_score,
    identityVerificationStatus: response.status
  }))
