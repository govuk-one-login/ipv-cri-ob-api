import type { TokenResponse } from '../clients/token-client'
import type { OBWorld } from '../world'

import { validTokenRequest } from '../data/token'
import { createSession } from '../helpers/session'
import {
  createAuthenticatedClients,
  createPublicClients,
  getPublicBaseUrl
} from '../utils/api-client'
import { Before } from '@cucumber/cucumber'

// the audit events test harness can't be queried from staging atm
const AUDIT_EVENTS_ENVIRONMENTS = ['dev', 'build']

Before({ tags: '@needs-audit-events' }, function () {
  return AUDIT_EVENTS_ENVIRONMENTS.includes(process.env['ENVIRONMENT'] ?? '')
    ? undefined
    : 'skipped'
})

Before({}, async function (this: OBWorld) {
  const publicBaseUrl = getPublicBaseUrl()
  const { webhook } = createPublicClients(publicBaseUrl)
  this.webhook = webhook
})

Before({ tags: '@needs-session', timeout: 30000 }, async function (this: OBWorld) {
  await createSession(this)
})

Before(
  { tags: 'not @api-test and not @QualityGateSmokeTest and not @QualityGateIntegrationTest' },
  async function (this: OBWorld) {
    const publicBaseUrl = getPublicBaseUrl()
    const tokenResponse = await this.token.createToken(validTokenRequest)
    const { identityVerification, issueCredential } = createAuthenticatedClients(
      publicBaseUrl,
      tokenResponse.json<TokenResponse>()
    )
    this.identityVerification = identityVerification
    this.issueCredential = issueCredential
  }
)
