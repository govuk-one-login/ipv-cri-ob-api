import type { OBWorld } from '../world'

import { When } from '@cucumber/cucumber'
import { setTimeout as sleep } from 'node:timers/promises'

const EVIDENCE_WAIT_MS = 60_000
const NOT_READY_STATUS = 202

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
      await sleep(2_000)
      this.lastResponse = await this.evidence.getEvidence()
    }
  }
)
