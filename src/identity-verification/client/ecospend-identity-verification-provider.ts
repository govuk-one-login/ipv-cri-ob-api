import type { BaseHttpClient } from '@common/client/base-http-client'
import type { IdentityVerificationProvider } from '@src/identity-verification/model/identity-verification-provider'

import { describeZodIssues } from '@common/util/zod'
import {
  toEcospendIdentityVerificationRequest,
  toEcospendIdentityVerificationUrl
} from '@src/identity-verification/model/ecospend/ecospend-identity-verification-request'
import {
  ecospendIdentityVerificationResponseSchema,
  EcospendIdentityVerificationStatus
} from '@src/identity-verification/model/ecospend/ecospend-identity-verification-response'

interface EcospendIdentityVerificationProviderCollaborators {
  httpClient: BaseHttpClient
}

export const createEcospendIdentityVerificationProvider = (
  collaborators: EcospendIdentityVerificationProviderCollaborators
): IdentityVerificationProvider => ({
  verify: async (params) => {
    const responseBody = await collaborators.httpClient.postJson({
      accessToken: params.accessToken,
      body: toEcospendIdentityVerificationRequest(params),
      profile: params.profile,
      url: toEcospendIdentityVerificationUrl(params)
    })

    const parsedResponse = ecospendIdentityVerificationResponseSchema.safeParse(responseBody)
    if (!parsedResponse.success) {
      throw new Error(
        `Unexpected ecospend identity verification response body: ${describeZodIssues(parsedResponse.error)} [endpoint profile: ${params.profile}]`
      )
    }

    // retriable failure states are rejected and placed back onto the queue
    if (parsedResponse.data.status === EcospendIdentityVerificationStatus.FAILED) {
      throw new Error(
        `Ecospend identity verification failed, returning to queue [endpoint profile: ${params.profile}]`
      )
    }

    return {
      identityVerificationStatus: parsedResponse.data.status,
      personalDetailsScore: parsedResponse.data.personalDetailsScore
    }
  }
})
