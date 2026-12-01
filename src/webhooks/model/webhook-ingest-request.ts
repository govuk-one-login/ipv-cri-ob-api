import { jsonBodySchema } from '@common/model/json-body'
import { z } from 'zod'

export const webhookIngestRequestSchema = jsonBodySchema
  .pipe(
    z.object({
      event_id: z.guid()
    })
  )
  .transform((o) => ({
    eventId: o.event_id
  }))

export type WebhookIngestRequest = z.infer<typeof webhookIngestRequestSchema>
