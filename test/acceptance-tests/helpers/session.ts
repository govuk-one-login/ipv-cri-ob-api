import type { SessionResponse } from '../clients/session-client'
import type { OBWorld } from '../world'

import { getTestHarnessExecuteUrl } from './test-harness'
import {
  type HeadlessCoreStubOverrides,
  startHeadlessCoreStub
} from '@govuk-one-login/cri-test-resources-helpers'

export const createSession = async (
  world: OBWorld,
  overrides?: HeadlessCoreStubOverrides
): Promise<void> => {
  const { client_id, request } = await startHeadlessCoreStub(getTestHarnessExecuteUrl(), overrides)
  const sessionResponse = await world.session.createSession({ client_id, request })
  if (sessionResponse.status() !== 201)
    throw new Error(
      `Session creation failed: ${sessionResponse.status()} ${sessionResponse.text()}`
    )
  const { redirect_uri, session_id, state } = sessionResponse.json<SessionResponse>()
  world.sessionId = session_id
  world.sessionState = state
  world.sessionRedirectUri = redirect_uri
}
