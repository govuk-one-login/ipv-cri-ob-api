import { apiFetch, type ApiResponse, mergeHeaders } from '../utils/api-client'
import { ssmConfigProvider } from '../utils/ssm-config-provider'
import { createHmac } from 'node:crypto'

export class WebhooksClient {
  private readonly endpoint: string

  constructor(baseUrl: string) {
    this.endpoint = `${baseUrl}`
  }

  async generateSignature(requestBody: Buffer | string, thirdparty: string): Promise<string> {
    const signingSecret = await ssmConfigProvider.getByName(
      `/${process.env['PARAMETER_PREFIX']}/webhook-ingest/signing-secrets/${thirdparty}`
    )

    return createHmac('sha256', signingSecret ?? '')
      .update(requestBody)
      .digest('hex')
  }

  async postWebhook(body: string, signature?: string, options?: RequestInit): Promise<ApiResponse> {
    let headers = mergeHeaders({ 'Content-Type': 'application/json' }, options?.headers)
    if (signature) {
      headers['x-signature'] = signature
    }

    return apiFetch(`${this.endpoint}/webhooks`, {
      ...options,
      body: body,
      headers: headers,
      method: 'POST'
    })
  }
}
