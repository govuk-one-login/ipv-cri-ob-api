import type { ConsentEvent } from '@src/webhooks/model/consent-event'

import { jsonBodySchema } from '@common/model/json-body'
import { ConsentEventType } from '@src/webhooks/model/consent-event'
import { z } from 'zod'

const EcospendWebhookType = {
  ACCOUNT_CREATED: 'Account.Created',
  ACCOUNT_ASSESSMENT_NOT_VALID: 'AccountAssessment.NotValid',
  ACCOUNT_ASSESSMENT_VALID: 'AccountAssessment.Valid',
  ACCOUNT_TRANSACTION_CREATED: 'AccountTransaction.Created',
  ACCOUNT_TRANSACTION_FAILED: 'AccountTransaction.Failed',
  ACCOUNT_TRANSACTION_MODIFIED: 'AccountTransaction.Modified',
  ACCOUNT_TRANSACTION_PROCESSED: 'AccountTransaction.Processed',
  CONSENT_AUTHORISED: 'Consent.Authorized',
  CONSENT_CANCELLED: 'Consent.Canceled',
  CONSENT_EXPIRATION_WARNING: 'Consent.ExpirationWarning',
  CONSENT_EXPIRED: 'Consent.Expired',
  CONSENT_FAILED: 'Consent.Failed',
  CONSENT_RECONFIRM_WARNING: 'Consent.ReconfirmWarning',
  CONSENT_REJECTED: 'Consent.Rejected',
  CONSENT_REVOKED: 'Consent.Revoked',
  CONSENT_TRANSACTION_PROCESSED: 'ConsentTransaction.Processed',
  DIRECT_DEBITS_CREATED: 'DirectDebits.Created',
  DIRECT_DEBITS_FAILED: 'DirectDebits.Failed',
  DIRECT_DEBITS_MODIFIED: 'DirectDebits.Modified',
  SCHEDULED_PAYMENTS_CREATED: 'ScheduledPayments.Created',
  SCHEDULED_PAYMENTS_FAILED: 'ScheduledPayments.Failed',
  SCHEDULED_PAYMENTS_MODIFIED: 'ScheduledPayments.Modified',
  STANDING_ORDERS_CREATED: 'StandingOrders.Created',
  STANDING_ORDERS_FAILED: 'StandingOrders.Failed',
  STANDING_ORDERS_MODIFIED: 'StandingOrders.Modified'
} as const

type EcospendWebhookType = (typeof EcospendWebhookType)[keyof typeof EcospendWebhookType]

const EcospendWebhookToConsentEventTypeMapping: Record<EcospendWebhookType, ConsentEventType> = {
  [EcospendWebhookType.ACCOUNT_CREATED]: ConsentEventType.ACCOUNT,
  [EcospendWebhookType.ACCOUNT_ASSESSMENT_NOT_VALID]: ConsentEventType.ACCOUNT_ASSESSMENT,
  [EcospendWebhookType.ACCOUNT_ASSESSMENT_VALID]: ConsentEventType.ACCOUNT_ASSESSMENT,
  [EcospendWebhookType.ACCOUNT_TRANSACTION_CREATED]: ConsentEventType.ACCOUNT_TRANSACTIONS,
  [EcospendWebhookType.ACCOUNT_TRANSACTION_FAILED]: ConsentEventType.ACCOUNT_TRANSACTIONS,
  [EcospendWebhookType.ACCOUNT_TRANSACTION_MODIFIED]: ConsentEventType.ACCOUNT_TRANSACTIONS,
  [EcospendWebhookType.ACCOUNT_TRANSACTION_PROCESSED]: ConsentEventType.ACCOUNT_CATEGORISATION,
  [EcospendWebhookType.CONSENT_AUTHORISED]: ConsentEventType.CONSENT,
  [EcospendWebhookType.CONSENT_CANCELLED]: ConsentEventType.CONSENT,
  [EcospendWebhookType.CONSENT_EXPIRATION_WARNING]: ConsentEventType.CONSENT_WARNING,
  [EcospendWebhookType.CONSENT_EXPIRED]: ConsentEventType.CONSENT,
  [EcospendWebhookType.CONSENT_FAILED]: ConsentEventType.CONSENT,
  [EcospendWebhookType.CONSENT_RECONFIRM_WARNING]: ConsentEventType.CONSENT_WARNING,
  [EcospendWebhookType.CONSENT_REJECTED]: ConsentEventType.CONSENT,
  [EcospendWebhookType.CONSENT_REVOKED]: ConsentEventType.CONSENT,
  [EcospendWebhookType.CONSENT_TRANSACTION_PROCESSED]: ConsentEventType.CONSENT_CATEGORISATION,
  [EcospendWebhookType.DIRECT_DEBITS_CREATED]: ConsentEventType.DIRECT_DEBITS,
  [EcospendWebhookType.DIRECT_DEBITS_FAILED]: ConsentEventType.DIRECT_DEBITS,
  [EcospendWebhookType.DIRECT_DEBITS_MODIFIED]: ConsentEventType.DIRECT_DEBITS,
  [EcospendWebhookType.SCHEDULED_PAYMENTS_CREATED]: ConsentEventType.SCHEDULED_PAYMENTS,
  [EcospendWebhookType.SCHEDULED_PAYMENTS_FAILED]: ConsentEventType.SCHEDULED_PAYMENTS,
  [EcospendWebhookType.SCHEDULED_PAYMENTS_MODIFIED]: ConsentEventType.SCHEDULED_PAYMENTS,
  [EcospendWebhookType.STANDING_ORDERS_CREATED]: ConsentEventType.STANDING_ORDERS,
  [EcospendWebhookType.STANDING_ORDERS_FAILED]: ConsentEventType.STANDING_ORDERS,
  [EcospendWebhookType.STANDING_ORDERS_MODIFIED]: ConsentEventType.STANDING_ORDERS
}

const isEcospendWebhookType = (value: string): value is EcospendWebhookType =>
  (Object.values(EcospendWebhookType) as string[]).includes(value)

const ecospendWebhookObjectSchema = z.object({
  consent_id: z.string().min(1),
  event_id: z.guid(),
  event_timestamp: z.iso.datetime({ offset: true }),
  event_value: z.string().min(1),
  record_id: z.string().min(1),
  record_type: z.string().min(1)
})

type EcospendWebhook = z.infer<typeof ecospendWebhookObjectSchema>

type ParsedEcospendWebhook =
  | { consentEvent: ConsentEvent; matched: true }
  | { matched: false; webhook: EcospendWebhook }

export const ecospendWebhookSchema = jsonBodySchema
  .pipe(ecospendWebhookObjectSchema)
  .transform((webhook): ParsedEcospendWebhook => {
    const ecospendWebhookType = `${webhook.record_type}.${webhook.event_value}`
    if (isEcospendWebhookType(ecospendWebhookType)) {
      return {
        consentEvent: {
          consentId: webhook.consent_id,
          eventId: webhook.event_id,
          eventTimestamp: new Date(webhook.event_timestamp).toISOString(),
          eventType: EcospendWebhookToConsentEventTypeMapping[ecospendWebhookType],
          eventValue: webhook.event_value,
          recordId: webhook.record_id
        },
        matched: true
      }
    } else {
      return { matched: false, webhook }
    }
  })
