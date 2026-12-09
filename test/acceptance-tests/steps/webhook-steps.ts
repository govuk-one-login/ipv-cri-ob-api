import type { OBWorld } from '../world'

import { buildWebhookBody } from '../data/webhook'
import { Then, When } from '@cucumber/cucumber'

When(
  'I post a {string} webhook of value {string}',
  async function (this: OBWorld, recordType: string, eventValue: string) {
    const webhookBody = buildWebhookBody({
      consent_id: this.consentId,
      record_type: recordType,
      event_value: eventValue
    })
    const signature = await this.webhook.generateSignature(webhookBody, 'ecospend')
    this.lastResponse = await this.webhook.postWebhook(webhookBody, signature)
  }
)

When(
  'I post a {string} webhook of value {string} with no signature',
  async function (this: OBWorld, recordType: string, eventValue: string) {
    const webhookBody = buildWebhookBody({
      consent_id: this.consentId,
      record_type: recordType,
      event_value: eventValue
    })
    this.lastResponse = await this.webhook.postWebhook(webhookBody)
  }
)

When(
  'I post a {string} webhook of value {string} with an invalid signature',
  async function (this: OBWorld, recordType: string, eventValue: string) {
    const webhookBody = buildWebhookBody({
      consent_id: this.consentId,
      record_type: recordType,
      event_value: eventValue
    })
    const signature = '123456789'
    this.lastResponse = await this.webhook.postWebhook(webhookBody, signature)
  }
)

Then('I can see a WEBHOOK_RECEIVED audit event', function () {
  // Test harness to be updated to facilitate testing of the async web events
  console.log('pending')
})

Then('I cannot see a WEBHOOK_RECEIVED audit event', function () {
  // Test harness to be updated to facilitate testing of the async web events
  console.log('pending')
})
