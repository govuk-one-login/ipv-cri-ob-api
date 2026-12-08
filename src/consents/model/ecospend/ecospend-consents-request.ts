import type { CreateConsentParams } from '@src/consents/model/consents-provider'

const ECOSPEND_CONSENT_REQUEST_PERMISSIONS = [
  'Account',
  'Balance',
  'Transactions',
  'Parties',
  'DirectDebits',
  'StandingOrders'
] as const

export interface EcospendConsentsRequest {
  additional_params?: string // "foo=bar,baz=qux"
  bank_id: string
  creation_reason: string
  permissions: readonly string[]
  redirect_url: string
  user_info?: {
    name: string
    surname: string
  }
}

export const toEcospendConsentsRequest = (
  params: CreateConsentParams
): EcospendConsentsRequest => ({
  bank_id: params.bankId,
  permissions: ECOSPEND_CONSENT_REQUEST_PERMISSIONS,
  creation_reason: 'Algorithm',
  redirect_url: params.returnUrl
})
