import type { WebhookIngestConfig } from '@src/webhooks/model/webhook-ingest-config'

import { logger } from '@govuk-one-login/cri-logger'

import crypto from 'node:crypto'

interface VerifySignatureRequest {
  eventBody: string
  providedSignature: string
  signingSecret: WebhookIngestConfig['signingSecrets'][number]
}

export const verifySignature = ({
  signingSecret,
  eventBody,
  providedSignature
}: VerifySignatureRequest): boolean => {
  const computedSignature = crypto
    .createHmac('sha256', signingSecret.value)
    .update(eventBody)
    .digest('hex')

  const computedSignatureBuffer = Buffer.from(computedSignature)
  const providedSignatureBuffer = Buffer.from(providedSignature)

  const isValid =
    computedSignatureBuffer.length === providedSignatureBuffer.length &&
    crypto.timingSafeEqual(computedSignatureBuffer, providedSignatureBuffer)

  if (isValid) {
    logger.info('Signature verified', { parameter_name: signingSecret.name })
  }

  return isValid
}
