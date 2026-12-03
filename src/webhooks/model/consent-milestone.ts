import type { ConsentEvent } from '@src/webhooks/model/consent-event'

import { ConsentEventType } from '@src/webhooks/model/consent-event'

export const ConsentMilestones = {
  ACCOUNT_CREATED: 'AccountCreated',
  CONSENT_AUTHORISED: 'ConsentAuthorised'
} as const

export type ConsentMilestone = (typeof ConsentMilestones)[keyof typeof ConsentMilestones]

export const toConsentMilestone = (event: ConsentEvent): ConsentMilestone | undefined => {
  if (event.eventType === ConsentEventType.CONSENT && event.eventValue === 'Authorized') {
    return ConsentMilestones.CONSENT_AUTHORISED
  }
  if (event.eventType === ConsentEventType.ACCOUNT && event.eventValue === 'Created') {
    return ConsentMilestones.ACCOUNT_CREATED
  }
  return undefined
}

export const isReadyForIdentityVerification = (milestones: ReadonlySet<ConsentMilestone>) =>
  Object.values(ConsentMilestones).every((milestone) => milestones.has(milestone))
