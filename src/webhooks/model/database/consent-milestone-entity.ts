import type { ConsentMilestone } from '@src/webhooks/model/consent-milestone'

import { nowSeconds } from '@common/util/time'
import { CONSENT_EVENT_TTL_SECONDS } from '@src/webhooks/model/database/consent-event-entity'

export const CONSENT_MILESTONES_RECORD_KEY = 'Milestones'

export interface ConsentMilestoneEntity {
  consentId: string
  milestones: Set<ConsentMilestone>
  recordKey: typeof CONSENT_MILESTONES_RECORD_KEY
  ttl: number
}

export interface ConsentMilestoneUpdate {
  consentId: string
  milestone: ConsentMilestone
  ttl: number
}

export const toConsentMilestoneUpdate = (
  consentId: string,
  milestone: ConsentMilestone
): ConsentMilestoneUpdate => ({
  consentId,
  milestone,
  ttl: nowSeconds() + CONSENT_EVENT_TTL_SECONDS
})
