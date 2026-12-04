import type { AuditableSessionItem } from '@common/model/session'
import type { SessionItem } from '@govuk-one-login/cri-types'

import { AuditEvents } from '@common/model/audit-events'
import {
  buildAndSendAuditEvent,
  buildBaseAuditEvent,
  sendAuditEvent
} from '@govuk-one-login/cri-audit'

const THIRD_PARTY_SERVICE = 'Ecospend/AIS'

export interface AuditEventPublisher {
  publishJourneyEnd: (event: JourneyEndEvent) => Promise<void>
  publishVCIssued: (event: CredentialIssuedEvent) => Promise<void>
  publishWebhookReceived: (event: WebhookReceivedEvent) => Promise<void>
}

export interface AuditEventPublisherConfig {
  componentId: string
  queueUrl: string
}

export interface CredentialIssuedEvent {
  session: AuditableSessionItem
}

export interface JourneyEndEvent {
  session: AuditableSessionItem
}

export interface WebhookReceivedEvent {
  consentId: string
  eventType: string
  eventValue: string
}

export const createAuditEventPublisher = (
  config: AuditEventPublisherConfig
): AuditEventPublisher => ({
  publishJourneyEnd: (event) =>
    buildAndSendAuditEvent(
      config.queueUrl,
      AuditEvents.END,
      config.componentId,
      event.session as SessionItem
    ),
  publishVCIssued: (event) =>
    buildAndSendAuditEvent(
      config.queueUrl,
      AuditEvents.VC_ISSUED,
      config.componentId,
      event.session as SessionItem
    ),
  publishWebhookReceived: (event: WebhookReceivedEvent) =>
    sendAuditEvent(config.queueUrl, {
      ...buildBaseAuditEvent(AuditEvents.WEBHOOK_RECEIVED, config.componentId),
      extensions: {
        thirdPartyService: THIRD_PARTY_SERVICE,
        consentId: event.consentId,
        recordType: event.eventType,
        eventValue: event.eventValue
      }
    })
})
