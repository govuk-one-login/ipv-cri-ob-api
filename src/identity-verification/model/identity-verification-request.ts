import { jsonBodySchema } from '@common/model/json-body'
import { z } from 'zod'

const identityVerificationRequestObjectSchema = z.object({
  consentId: z.string().min(1)
})

export type IdentityVerificationRequest = z.infer<typeof identityVerificationRequestObjectSchema>

export const identityVerificationRequestSchema = jsonBodySchema.pipe(
  identityVerificationRequestObjectSchema
)
