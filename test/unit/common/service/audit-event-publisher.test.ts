import type { SendMessageCommand, SQSClient } from '@aws-sdk/client-sqs'
import type { AuditableSessionItem } from '@common/model/session'

import { createAuditEventPublisher } from '@common/service/audit-event-publisher'
import { setSqsClient } from '@govuk-one-login/cri-audit'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const NOW_MS = 690_768_000_000
const QUEUE_URL = 'https://sqs.example.test/audit'

interface SentMessage {
  event: unknown
  queueUrl: string | undefined
}

const buildSession = (): AuditableSessionItem => ({
  clientIpAddress: '127.0.0.1',
  clientSessionId: 'journey-123',
  persistentSessionId: 'persistent-123',
  sessionId: 'session-123',
  subject: 'subject-xyz'
})

describe('createAuditEventPublisher', () => {
  let sent: SentMessage[]

  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(NOW_MS)
    sent = []
    setSqsClient({
      send: async (command: SendMessageCommand) => {
        sent.push({
          event: JSON.parse(command.input.MessageBody ?? ''),
          queueUrl: command.input.QueueUrl
        })
        return { $metadata: {}, MessageId: 'message-1' }
      }
    } as unknown as SQSClient)
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  const publisher = createAuditEventPublisher({
    componentId: 'https://review-ob.test.account.gov.uk',
    queueUrl: QUEUE_URL
  })

  const expectedUser = {
    govuk_signin_journey_id: 'journey-123',
    ip_address: '127.0.0.1',
    persistent_session_id: 'persistent-123',
    session_id: 'session-123',
    user_id: 'subject-xyz'
  }

  it('sends a vc issued event for the session', async () => {
    await publisher.publishVCIssued({ session: buildSession() })

    expect(sent).toEqual([
      {
        event: {
          component_id: 'https://review-ob.test.account.gov.uk',
          event_name: 'OB_CRI_TEST_VC_ISSUED',
          event_timestamp_ms: NOW_MS,
          timestamp: Math.round(NOW_MS / 1000),
          user: expectedUser
        },
        queueUrl: QUEUE_URL
      }
    ])
  })

  it('sends a journey end event for the session', async () => {
    await publisher.publishJourneyEnd({ session: buildSession() })

    expect(sent).toEqual([
      {
        event: {
          component_id: 'https://review-ob.test.account.gov.uk',
          event_name: 'OB_CRI_TEST_END',
          event_timestamp_ms: NOW_MS,
          timestamp: Math.round(NOW_MS / 1000),
          user: expectedUser
        },
        queueUrl: QUEUE_URL
      }
    ])
  })

  it('sends a webhook received event with no user', async () => {
    await publisher.publishWebhookReceived({
      consentId: '000-aaa-bbb',
      eventType: 'Consent',
      eventValue: 'Authorized'
    })

    expect(sent).toEqual([
      {
        event: {
          component_id: 'https://review-ob.test.account.gov.uk',
          event_name: 'OB_CRI_TEST_WEBHOOK_RECEIVED',
          event_timestamp_ms: NOW_MS,
          timestamp: Math.round(NOW_MS / 1000),
          extensions: {
            consentId: '000-aaa-bbb',
            eventValue: 'Authorized',
            recordType: 'Consent',
            thirdPartyService: 'Ecospend/AIS'
          }
        },
        queueUrl: QUEUE_URL
      }
    ])
  })
})
