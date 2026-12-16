export const componentId = (): string => {
  const environment = process.env['ENVIRONMENT']
  if (!environment) throw new Error('ENVIRONMENT is not set')
  return `review-ob.${environment}.account.gov.uk`
}

export const auditEventName = (name: string): string => {
  const prefix = process.env['AUDIT_EVENT_NAME_PREFIX']
  if (!prefix) throw new Error('AUDIT_EVENT_NAME_PREFIX is not set')
  return `${prefix}_${name}`
}
