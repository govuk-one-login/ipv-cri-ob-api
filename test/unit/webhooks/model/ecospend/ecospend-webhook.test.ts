import { ConsentEventType } from '@src/webhooks/model/consent-event'
import { ecospendWebhookSchema } from '@src/webhooks/model/ecospend/ecospend-webhook'
import { describe, expect, it } from 'vitest'

const CONSENT_ID = '024c9398-c125-4116-946f-47824339a191'
const ACCOUNT_ID = '0a180727-39f0-4243-aadb-f53021e7b7e2'

const buildWebhookBody = (overrides: Record<string, unknown> = {}) =>
  JSON.stringify({
    consent_id: CONSENT_ID,
    event_id: '4e1258d4-2c11-4b74-a8ae-3a3699294855',
    event_timestamp: '2026-11-30T16:02:24.663+00:00',
    event_value: 'Created',
    record_id: ACCOUNT_ID,
    record_type: 'Account',
    ...overrides
  })

describe('ecospendWebhookSchema', () => {
  it('maps a known webhook type to a consent event', () => {
    const result = ecospendWebhookSchema.parse(
      buildWebhookBody({ event_value: 'Failed', record_type: 'StandingOrders' })
    )

    expect(result).toEqual({
      consentEvent: {
        consentId: CONSENT_ID,
        eventId: '4e1258d4-2c11-4b74-a8ae-3a3699294855',
        eventTimestamp: '2026-11-30T16:02:24.663Z',
        eventType: ConsentEventType.STANDING_ORDERS,
        eventValue: 'Failed',
        recordId: ACCOUNT_ID
      },
      matched: true
    })
  })

  it.each([
    ['Account', 'Created', ConsentEventType.ACCOUNT],
    ['AccountAssessment', 'Valid', ConsentEventType.ACCOUNT_ASSESSMENT],
    ['AccountAssessment', 'NotValid', ConsentEventType.ACCOUNT_ASSESSMENT],
    ['AccountTransaction', 'Created', ConsentEventType.ACCOUNT_TRANSACTIONS],
    ['AccountTransaction', 'Modified', ConsentEventType.ACCOUNT_TRANSACTIONS],
    ['AccountTransaction', 'Failed', ConsentEventType.ACCOUNT_TRANSACTIONS],
    ['AccountTransaction', 'Processed', ConsentEventType.ACCOUNT_CATEGORISATION],
    ['Consent', 'Authorized', ConsentEventType.CONSENT],
    ['Consent', 'Canceled', ConsentEventType.CONSENT],
    ['Consent', 'Expired', ConsentEventType.CONSENT],
    ['Consent', 'Failed', ConsentEventType.CONSENT],
    ['Consent', 'Rejected', ConsentEventType.CONSENT],
    ['Consent', 'Revoked', ConsentEventType.CONSENT],
    ['Consent', 'ExpirationWarning', ConsentEventType.CONSENT_WARNING],
    ['Consent', 'ReconfirmWarning', ConsentEventType.CONSENT_WARNING],
    ['ConsentTransaction', 'Processed', ConsentEventType.CONSENT_CATEGORISATION],
    ['DirectDebits', 'Created', ConsentEventType.DIRECT_DEBITS],
    ['ScheduledPayments', 'Created', ConsentEventType.SCHEDULED_PAYMENTS],
    ['StandingOrders', 'Created', ConsentEventType.STANDING_ORDERS]
  ])('matches %s %s as %s', (ecospendRecordType, eventValue, eventType) => {
    const result = ecospendWebhookSchema.parse(
      buildWebhookBody({ event_value: eventValue, record_type: ecospendRecordType })
    )

    expect(result).toEqual({
      consentEvent: expect.objectContaining({ eventType }),
      matched: true
    })
  })

  it.each([
    ['an unknown record type', 'PaylinkPayment', 'Completed'],
    ['an unknown event value', 'Consent', 'Suspended'],
    ['the documented singular spelling', 'StandingOrder', 'Created'],
    ['a prototype key', 'constructor', 'name']
  ])('flags %s as unrecognised', (_, ecospendRecordType, eventValue) => {
    const result = ecospendWebhookSchema.parse(
      buildWebhookBody({ event_value: eventValue, record_type: ecospendRecordType })
    )

    expect(result).toEqual({
      webhook: {
        consent_id: CONSENT_ID,
        event_id: '4e1258d4-2c11-4b74-a8ae-3a3699294855',
        event_timestamp: '2026-11-30T16:02:24.663+00:00',
        event_value: eventValue,
        record_id: ACCOUNT_ID,
        record_type: ecospendRecordType
      },
      matched: false
    })
  })

  it('normalises a zulu timestamp', () => {
    const result = ecospendWebhookSchema.parse(
      buildWebhookBody({ event_timestamp: '2021-08-04T14:15:22Z' })
    )

    expect(result).toEqual({
      consentEvent: expect.objectContaining({ eventTimestamp: '2021-08-04T14:15:22.000Z' }),
      matched: true
    })
  })

  it('rejects a body that is not JSON', () => {
    expect(ecospendWebhookSchema.safeParse('not json').success).toBe(false)
  })

  it.each(['consent_id', 'event_id', 'event_timestamp', 'event_value', 'record_id', 'record_type'])(
    'rejects a webhook missing %s',
    (field) => {
      const body = buildWebhookBody({ [field]: undefined })

      expect(ecospendWebhookSchema.safeParse(body).success).toBe(false)
    }
  )

  it('rejects a timestamp without an offset', () => {
    const body = buildWebhookBody({ event_timestamp: '2026-11-30T16:02:24.663' })

    expect(ecospendWebhookSchema.safeParse(body).success).toBe(false)
  })
})
