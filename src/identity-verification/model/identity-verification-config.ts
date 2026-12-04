import { z } from 'zod'

export const CONSENT_ID_PLACEHOLDER = '{consentId}'

export const identityVerificationConfigSchema = z
  .object({
    'endpoint-url': z
      .url({ protocol: /^https?$/ })
      .refine((url) => url.includes(CONSENT_ID_PLACEHOLDER), {
        message: `must contain ${CONSENT_ID_PLACEHOLDER}`
      })
  })
  .transform((o) => ({
    endpointUrl: o['endpoint-url']
  }))

export type IdentityVerificationConfig = z.infer<typeof identityVerificationConfigSchema>
