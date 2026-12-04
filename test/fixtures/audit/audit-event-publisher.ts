import type { AuditEventName } from '@common/model/audit-events'
import type { AuditableSessionItem } from '@common/model/session'
import type { AuditEventPublisher } from '@common/service/audit-event-publisher'

import { AuditEvents } from '@common/model/audit-events'
import { vi } from 'vitest'

export interface PublishedAuditEvent {
  name: AuditEventName
  session?: AuditableSessionItem
}

export const createFakeAuditEventPublisher = () => {
  const events: PublishedAuditEvent[] = []
  const publisher = {
    publishJourneyEnd: vi.fn<AuditEventPublisher['publishJourneyEnd']>(async ({ session }) => {
      events.push({ name: AuditEvents.END, session })
    }),
    publishVCIssued: vi.fn<AuditEventPublisher['publishVCIssued']>(async ({ session }) => {
      events.push({ name: AuditEvents.VC_ISSUED, session })
    }),
    publishWebhookReceived: vi.fn<AuditEventPublisher['publishWebhookReceived']>(async () => {
      events.push({ name: AuditEvents.WEBHOOK_RECEIVED })
    })
  } satisfies AuditEventPublisher
  return { events, publisher }
}

export type FakeAuditEventPublisher = ReturnType<typeof createFakeAuditEventPublisher>
