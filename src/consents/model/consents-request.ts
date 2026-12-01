import { jsonBodySchema } from '@common/model/json-body'
import { z } from 'zod'

export const consentsRequestSchema = jsonBodySchema
  .pipe(
    z.object({
      bank_id: z.string().min(1),
      return_url: z.url({ protocol: /^https?$/ })
    })
  )
  .transform((o) => ({
    bankId: o.bank_id,
    returnUrl: o.return_url
  }))

export type ConsentsRequest = z.infer<typeof consentsRequestSchema>
