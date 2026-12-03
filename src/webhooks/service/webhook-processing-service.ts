import type { AuditEventPublisher } from '@common/service/audit-event-publisher'
import type { ConsentEventsRepository } from '@src/webhooks/client/consent-events-repository'
import type { SQSBatchItemFailure, SQSRecord } from 'aws-lambda'

import { describeZodIssues } from '@common/util/zod'
import { logger } from '@govuk-one-login/cri-logger'
import { toConsentEventEntity } from '@src/webhooks/model/database/consent-event-entity'
import { ecospendWebhookSchema } from '@src/webhooks/model/ecospend/ecospend-webhook'

export type WebhookProcessingService = (records: SQSRecord[]) => Promise<SQSBatchItemFailure[]>

interface WebhookProcessingServiceCollaborators {
  auditEventPublisher: AuditEventPublisher
  consentEventsRepository: ConsentEventsRepository
}

export const createWebhookProcessingService = (
  collaborators: WebhookProcessingServiceCollaborators
): WebhookProcessingService => {
  const processRecord = async (record: SQSRecord): Promise<void> => {
    const parsedWebhook = ecospendWebhookSchema.safeParse(record.body)
    if (!parsedWebhook.success) {
      throw new Error(`Invalid webhook: ${describeZodIssues(parsedWebhook.error)}`)
    }

    if (!parsedWebhook.data.matched) {
      const { webhook } = parsedWebhook.data
      logger.warn('Unknown webhook type', {
        consent_id: webhook.consent_id,
        event_id: webhook.event_id,
        event_value: webhook.event_value,
        record_type: webhook.record_type
      })
      return
    }

    const { consentEvent } = parsedWebhook.data
    const logAttributes = {
      consent_id: consentEvent.consentId,
      event_id: consentEvent.eventId,
      event_type: consentEvent.eventType,
      event_value: consentEvent.eventValue
    }

    const stored = await collaborators.consentEventsRepository.putConsentEventIfNewer(
      toConsentEventEntity(consentEvent)
    )
    if (!stored) {
      logger.info('Stale event ignored', logAttributes)
      return
    }

    logger.info('Consent event stored', logAttributes)
    await collaborators.auditEventPublisher.publishWebhookReceived({
      consentId: consentEvent.consentId,
      eventType: consentEvent.eventType,
      eventValue: consentEvent.eventValue
    })
  }

  return async (records) => {
    const results = await Promise.allSettled(records.map(processRecord))
    return results.flatMap((result, index): SQSBatchItemFailure[] => {
      if (result.status === 'fulfilled') {
        return []
      }
      const { messageId } = records[index]!
      logger.error('Failed to process webhook', { error: result.reason, message_id: messageId })
      return [{ itemIdentifier: messageId }]
    })
  }
}
