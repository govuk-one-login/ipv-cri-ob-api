import { z } from 'zod'

export const webhookIngestConfigSchema = z
  .array(
    z.object({
      configPath: z.string(),
      parameters: z.record(z.string(), z.string().min(1))
    })
  )
  .transform((configs) => ({
    signingSecrets: configs.flatMap(({ configPath, parameters }) =>
      Object.entries(parameters).map(([name, value]) => ({ name: `${configPath}/${name}`, value }))
    )
  }))

export type WebhookIngestConfig = z.infer<typeof webhookIngestConfigSchema>
