import type { OBWorld } from '../world'

import { buildWebhookBody } from '../data/webhook'
import { auditEventName, componentId } from '../helpers/audit-events'
import { getTestHarnessExecuteUrl } from '../helpers/test-harness'
import { Then, When } from '@cucumber/cucumber'
import { pollForAuditEvents } from '@govuk-one-login/cri-test-resources-helpers'

import assert from 'node:assert/strict'

const AUDIT_EVENT_WAIT_MS = 30_000

interface WebhookReceivedEvent {
  extensions: {
    consentId: string
    eventValue: string
    recordType: string
  }
}

const prepareWebhook = (world: OBWorld, webhookType: string): string => {
  const [recordType, eventValue] = webhookType.split('.')
  if (!recordType || !eventValue)
    throw new Error(`Expected a "<record_type>.<event_value>" webhook type, got "${webhookType}"`)
  world.lastWebhook = { consentId: world.consentId, eventValue, recordType }
  return buildWebhookBody({
    consent_id: world.consentId,
    record_type: recordType,
    event_value: eventValue
  })
}

When('Ecospend sends a {string} webhook', async function (this: OBWorld, webhookType: string) {
  const webhookBody = prepareWebhook(this, webhookType)
  const signature = await this.webhook.generateSignature(webhookBody)
  this.lastResponse = await this.webhook.postWebhook(webhookBody, signature)
})

When(
  'Ecospend sends a {string} webhook without a signature',
  async function (this: OBWorld, webhookType: string) {
    const webhookBody = prepareWebhook(this, webhookType)
    this.lastResponse = await this.webhook.postWebhook(webhookBody)
  }
)

When(
  'Ecospend sends a {string} webhook with an invalid signature',
  async function (this: OBWorld, webhookType: string) {
    const webhookBody = prepareWebhook(this, webhookType)
    const signature = '123456789'
    this.lastResponse = await this.webhook.postWebhook(webhookBody, signature)
  }
)

Then(
  'a WEBHOOK_RECEIVED audit event is published for the webhook',
  { timeout: AUDIT_EVENT_WAIT_MS + 10_000 },
  async function (this: OBWorld) {
    const { consentId, eventValue, recordType } = this.lastWebhook
    const events = await pollForAuditEvents<WebhookReceivedEvent>({
      baseUrl: getTestHarnessExecuteUrl(),
      eventName: auditEventName('WEBHOOK_RECEIVED'),
      partition: { componentId: componentId() },
      matches: ({ extensions }) =>
        extensions.consentId === consentId &&
        extensions.recordType === recordType &&
        extensions.eventValue === eventValue,
      timeoutMs: AUDIT_EVENT_WAIT_MS,
      pollIntervalMs: 2_000
    })
    assert.equal(events.length, 1, `Expected one WEBHOOK_RECEIVED event, found ${events.length}`)
  }
)
