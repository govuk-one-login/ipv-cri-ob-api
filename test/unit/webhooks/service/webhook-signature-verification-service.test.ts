import { logger } from '@govuk-one-login/cri-logger'
import { verifySignature } from '@src/webhooks/service/webhook-signature-verification-service'
import { afterEach, beforeEach, describe, expect, it, type MockInstance, vi } from 'vitest'

import crypto from 'node:crypto'

const SIGNING_KEY = 'test-signing-key'
const SIGNING_SECRET = { name: '/test/webhook-ingest/ecospend', value: SIGNING_KEY }
const EVENT_BODY = '{"event_id":"event-123"}'

const computeSignature = (body: string, key: string = SIGNING_KEY) =>
  crypto.createHmac('sha256', key).update(body).digest('hex')

describe('verifySignature', () => {
  let infoSpy: MockInstance

  beforeEach(() => {
    infoSpy = vi.spyOn(logger, 'info').mockImplementation(() => {})
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('returns true for valid signature', () => {
    const providedSignature = computeSignature(EVENT_BODY, SIGNING_KEY)

    expect(
      verifySignature({ signingSecret: SIGNING_SECRET, eventBody: EVENT_BODY, providedSignature })
    ).toBe(true)
  })

  it('logs the parameter name of the secret that verified the signature', () => {
    const providedSignature = computeSignature(EVENT_BODY, SIGNING_KEY)

    verifySignature({ signingSecret: SIGNING_SECRET, eventBody: EVENT_BODY, providedSignature })

    expect(infoSpy).toHaveBeenCalledWith('Signature verified', {
      parameter_name: '/test/webhook-ingest/ecospend'
    })
  })

  it('does not log a parameter name for an invalid signature', () => {
    verifySignature({
      signingSecret: SIGNING_SECRET,
      eventBody: EVENT_BODY,
      providedSignature: 'invalid-signature'
    })

    expect(infoSpy).not.toHaveBeenCalled()
  })

  it('returns false for invalid signature', () => {
    expect(
      verifySignature({
        signingSecret: SIGNING_SECRET,
        eventBody: EVENT_BODY,
        providedSignature: 'invalid-signature'
      })
    ).toBe(false)
  })

  it('returns false for signature with wrong key', () => {
    const providedSignature = computeSignature(EVENT_BODY, 'wrong-key')

    expect(
      verifySignature({ signingSecret: SIGNING_SECRET, eventBody: EVENT_BODY, providedSignature })
    ).toBe(false)
  })

  it('returns false for signature with wrong body', () => {
    const providedSignature = computeSignature('wrong-body', SIGNING_KEY)

    expect(
      verifySignature({ signingSecret: SIGNING_SECRET, eventBody: EVENT_BODY, providedSignature })
    ).toBe(false)
  })

  it('returns false for signature with different length', () => {
    expect(
      verifySignature({
        signingSecret: SIGNING_SECRET,
        eventBody: EVENT_BODY,
        providedSignature: 'short'
      })
    ).toBe(false)
  })
})
