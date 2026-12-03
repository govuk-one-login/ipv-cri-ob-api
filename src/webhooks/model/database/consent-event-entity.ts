import type { ConsentEvent, ConsentEventType } from '@src/webhooks/model/consent-event'

import { nowSeconds } from '@common/util/time'

export const CONSENT_EVENT_TTL_SECONDS = 3 * 24 * 60 * 60

export interface ConsentEventEntity {
  consentId: string
  eventId: string
  eventTimestamp: string
  eventType: ConsentEventType
  eventValue: string
  recordId: string
  recordKey: string
  ttl: number
}

export const toConsentEventEntity = (event: ConsentEvent): ConsentEventEntity => ({
  consentId: event.consentId,
  eventId: event.eventId,
  eventTimestamp: event.eventTimestamp,
  eventType: event.eventType,
  eventValue: event.eventValue,
  recordId: event.recordId,
  recordKey: `${event.eventType}#${event.recordId}`,
  ttl: nowSeconds() + CONSENT_EVENT_TTL_SECONDS
})
