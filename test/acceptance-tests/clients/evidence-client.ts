import { apiFetch, type ApiResponse, mergeHeaders } from '../utils/api-client'

export class EvidenceClient {
  private readonly endpoint: string
  private readonly sessionId: string

  constructor(baseUrl: string, sessionId: string) {
    this.endpoint = `${baseUrl}/evidence`
    this.sessionId = sessionId
  }

  async getEvidence(options?: RequestInit): Promise<ApiResponse> {
    return apiFetch(this.endpoint, {
      ...options,
      headers: mergeHeaders({ 'session-id': this.sessionId }, options?.headers)
    })
  }
}
