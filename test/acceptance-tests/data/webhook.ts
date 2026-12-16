export interface PostedWebhook {
  consentId: string
  eventValue: string
  recordType: string
}

export const buildWebhookBody = (overrides: Record<string, number | string> = {}) => {
  const dateNow = new Date()

  return JSON.stringify({
    consent_id: crypto.randomUUID(),
    event_id: crypto.randomUUID(),
    event_timestamp: dateNow.toISOString(),
    event_value: 'Created',
    record_id: crypto.randomUUID(),
    record_type: 'Account',
    ...overrides
  })
}
