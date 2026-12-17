import type { BankListResponse } from '../clients/banks-client'
import type { ConsentsResponse } from '../clients/consents-client'
import type { OBWorld } from '../world'

import { authoriseAtMockBank } from '../clients/mock-bank-client'
import { Given, When } from '@cucumber/cucumber'
import { setTimeout as sleep } from 'node:timers/promises'

const EVIDENCE_WAIT_MS = 60_000
const NOT_READY_STATUS = 202

Given('the user authorises the consent at their bank', async function (this: OBWorld) {
  const { url } = this.lastResponse.json<ConsentsResponse>()
  const { profile } = (await this.banks.getBanks()).json<BankListResponse>()
  if (profile !== 'UAT') return // STUB doesn't need to do this

  await authoriseAtMockBank(url)
})

When(
  'I request the evidence until it is ready',
  { timeout: EVIDENCE_WAIT_MS + 10_000 },
  async function (this: OBWorld) {
    const deadline = Date.now() + EVIDENCE_WAIT_MS
    this.lastResponse = await this.evidence.getEvidence()
    while (this.lastResponse.status() === NOT_READY_STATUS) {
      if (Date.now() > deadline) {
        throw new Error(`Evidence was not ready within ${EVIDENCE_WAIT_MS}ms`)
      }
      const retryAfter = this.lastResponse.header('Retry-After')
      const retryAfterSeconds = Number(retryAfter)
      if (!retryAfter || !Number.isInteger(retryAfterSeconds) || retryAfterSeconds < 0) {
        throw new Error(`Expected a Retry-After header in seconds, got ${retryAfter}`)
      }
      await sleep(retryAfterSeconds * 1000)
      this.lastResponse = await this.evidence.getEvidence()
    }
  }
)
