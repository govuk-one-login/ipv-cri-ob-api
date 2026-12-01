export const ConsentEventType = {
  ACCOUNT: 'Account',
  ACCOUNT_ASSESSMENT: 'AccountAssessment',
  ACCOUNT_TRANSACTIONS: 'AccountTransactions',
  ACCOUNT_CATEGORISATION: 'AccountCategorisation',
  CONSENT: 'Consent',
  CONSENT_CATEGORISATION: 'ConsentCategorisation',
  CONSENT_WARNING: 'ConsentWarning',
  DIRECT_DEBITS: 'DirectDebits',
  SCHEDULED_PAYMENTS: 'ScheduledPayments',
  STANDING_ORDERS: 'StandingOrders'
} as const

export interface ConsentEvent {
  consentId: string
  eventId: string
  eventTimestamp: string
  eventType: ConsentEventType
  eventValue: string
  recordId: string
}

export type ConsentEventType = (typeof ConsentEventType)[keyof typeof ConsentEventType]
